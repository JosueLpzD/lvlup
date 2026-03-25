from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
from services.blockchain_signer import signer_service
from config.database import database
import os
import time
from datetime import datetime, timedelta

router = APIRouter(prefix="/finance", tags=["Finance & Staking"])

# --- Modelos de Request/Response ---

class CommitmentConfig(BaseModel):
    user_address: str
    week_id: int
    mode: str = "HARD"  # "HARD" or "CUSTOM"
    selected_habit_ids: List[str] = []
    tx_hash: Optional[str] = None
    deposit_amount: Optional[str] = None
    status: str = "ACTIVE" # "ACTIVE" or "SETTLED"
    settlement_tx_hash: Optional[str] = None
    amount_returned: Optional[str] = None

class SettlementConfirmRequest(BaseModel):
    user_address: str
    week_id: int
    tx_hash: str
    amount_returned: str

class SettlementRequest(BaseModel):
    user_address: str
    week_id: int
    chain_id: Optional[int] = 84532  # Base Sepolia por defecto
    deposit_amount: Optional[str] = "0"  # Recibir como string para evitar overflow

class SettlementResponse(BaseModel):
    signature: str
    amount_to_return: int
    deadline: int
    user_address: str
    week_id: int

# --- Real Business Logic (MongoDB) ---

def get_week_dates(week_id: int, year: int = 2026):
    """Retorna lista de fechas (strings) para una semana ISO dada."""
    # Lunes de la semana
    start_date = datetime.strptime(f'{year}-W{week_id}-1', "%Y-W%W-%w")
    dates = []
    for i in range(7):
        day = start_date + timedelta(days=i)
        dates.append(day.strftime("%Y-%m-%d"))
    return dates

async def calculate_payout(user_address: str, week_id: int, deposit_amount_wei: int) -> int:
    """
    Calcula cuánto devolver al usuario basándose en su rendimiento REAL en MongoDB.
    
    MODO HARD: Cuenta TODOS los hábitos completados.
    MODO CUSTOM: Cuenta SOLO los hábitos seleccionados en la configuración.
    """
    # Usar el monto real depositado (o fallback a 0 si nada, aunque el contrato fallará si es 0)
    DEPOSIT_AMOUNT = deposit_amount_wei
    
    if DEPOSIT_AMOUNT == 0:
        return 0
    
    # 0. Get Commitment Config
    config = await database.commitment_configs.find_one({
        "user_address": user_address,
        "week_id": week_id
    })
    
    # Default to HARD mode if no config found
    mode = config["mode"] if config else "HARD"
    selected_ids = config["selected_habit_ids"] if config else []
    
    print(f"🕵️ Payout Logic: Mode={mode}, Selected={len(selected_ids)}")

    # 1. Obtener fechas de la semana solicitada
    current_iso_week = datetime.now().isocalendar()[1]
    target_week = week_id if week_id > 1 else current_iso_week
    week_dates = get_week_dates(target_week, datetime.now().year)
    
    # 2. Construir Query Base
    query = {
        "date": {"$in": week_dates}
    }
    
    # EN MODO CUSTOM: Filtrar solo los IDs seleccionados
    if mode == "CUSTOM" and selected_ids:
        query["habit_id"] = {"$in": selected_ids}
        
    total_relevant_blocks = await database.timeblocks.count_documents(query)
    
    # 3. Contar hábitos completados (dentro del conjunto relevante)
    query["completed"] = True
    completed_count = await database.timeblocks.count_documents(query)
    
    # 4. Regla de Negocio
    # Si no había nada que hacer (total=0), devolvemos todo (no penalty for chilling)
    if total_relevant_blocks == 0:
        return int(DEPOSIT_AMOUNT)

    # Calculate rate
    completion_rate = completed_count / total_relevant_blocks
    print(f"💰 Payout Debug: Mode {mode} | {completed_count}/{total_relevant_blocks} ({completion_rate:.2%})")
    
    if completion_rate >= 0.8: # Umbral del 80% para éxito
        # Retorno completo (Integer Math)
        return DEPOSIT_AMOUNT
    else:
        # Penalización proporcional: Paga lo que fallaste
        # Regla Dura (fija): -10% -> (Amount * 9) // 10
        return (DEPOSIT_AMOUNT * 9) // 10

# --- Endpoints ---

@router.post("/config")
async def save_commitment_config(config: CommitmentConfig):
    """Guarda la configuración de riesgos para una semana."""
    update_data = config.dict(exclude_unset=True)
    
    # Normalizar address a lowercase para consistencia en queries
    update_data["user_address"] = update_data["user_address"].lower()
    
    # Si deposit_amount parece ETH (contiene punto decimal), convertir a Wei string
    # El protocolo blockchain siempre trabaja en Wei (enteros)
    deposit = update_data.get("deposit_amount")
    if deposit and isinstance(deposit, str) and "." in deposit:
        try:
            from decimal import Decimal
            wei_value = int(Decimal(deposit) * Decimal("1000000000000000000"))  # 1e18
            update_data["deposit_amount"] = str(wei_value)
            print(f"✅ Converted deposit_amount: {deposit} ETH → {wei_value} Wei")
        except Exception as e:
            print(f"⚠️ Could not convert deposit_amount '{deposit}': {e}")
    
    await database.commitment_configs.update_one(
        {"user_address": update_data["user_address"], "week_id": config.week_id},
        {"$set": update_data},
        upsert=True
    )
    return {"message": "Configuración de compromiso guardada", "mode": config.mode}

@router.get("/config/{user_address}/{week_id}")
async def get_commitment_config(user_address: str, week_id: int):
    """Obtiene la configuración para una semana. `active` es False si está SETTLED."""
    config = await database.commitment_configs.find_one({
        "user_address": user_address.lower(),
        "week_id": week_id
    })
    
    if not config:
        return {"active": False, "mode": "NONE", "selected_habit_ids": []}
        
    config.pop("_id", None)
    
    # Un contrato SETTLED ya no está activo — el frontend NO debe mostrar badges
    is_active = config.get("status", "ACTIVE") != "SETTLED"
    
    return {
        "active": is_active,
        **config
    }

@router.get("/active-contract/{user_address}")
async def get_active_contract(user_address: str):
    """
    Devuelve el contrato ACTIVO más reciente del usuario.
    No requiere saber el week_id — el frontend no necesita tenerlo en localStorage.
    Busca por status ACTIVE (o ausencia de status) y devuelve el más reciente primero.
    """
    config = await database.commitment_configs.find_one(
        {
            "user_address": user_address.lower(),
            "status": {"$ne": "SETTLED"}  # Exclude settled contracts
        },
        sort=[("week_id", -1)]  # Most recent week first
    )
    
    if not config:
        return {"active": False, "mode": "NONE", "selected_habit_ids": [], "coveredHabitIds": []}
    
    config.pop("_id", None)
    return {"active": True, **config}


@router.get("/payout-preview/{user_address}/{week_id}")
async def get_payout_preview(user_address: str, week_id: int):
    """
    Preview en tiempo real del rendimiento del usuario y el pago estimado.
    NO firma nada, NO liquida nada — solo calcula y muestra.
    
    Analogía: Es como ver tu nota parcial en la plataforma antes del examen final.
    Sabes si vas aprobando o no, pero la nota final no se asigna hasta que termine el curso.
    """
    # 1. Obtener config del contrato
    config = await database.commitment_configs.find_one({
        "user_address": user_address.lower(),
        "status": {"$ne": "SETTLED"}
    }, sort=[("week_id", -1)])
    
    if not config:
        return {
            "has_contract": False,
            "total_blocks": 0,
            "completed_blocks": 0,
            "failed_blocks": 0,
            "completion_rate": 0,
            "threshold": 0.80,
            "is_passing": True,
            "estimated_return_percent": 100
        }
    
    contract_week = config.get("week_id", week_id)
    mode = config.get("mode", "HARD")
    selected_ids = config.get("selected_habit_ids", [])
    deposit_amount = config.get("deposit_amount", "0")
    
    # 2. Obtener fechas de la semana del contrato
    week_dates = get_week_dates(contract_week, datetime.now().year)
    
    # 3. Construir query base
    query: dict = {
        "user_address": user_address.lower(),
        "date": {"$in": week_dates}
    }
    
    # En modo CUSTOM, filtrar solo los hábitos seleccionados
    if mode == "CUSTOM" and selected_ids:
        query["habit_id"] = {"$in": selected_ids}
    
    # 4. Contar totales, completados, y fallados
    total_blocks = await database.timeblocks.count_documents(query)
    
    completed_query = {**query, "completed": True}
    completed_blocks = await database.timeblocks.count_documents(completed_query)
    
    failed_query = {**query, "failed": True}
    failed_blocks = await database.timeblocks.count_documents(failed_query)
    
    # 5. Calcular tasa de completitud y resultado estimado
    completion_rate = (completed_blocks / total_blocks) if total_blocks > 0 else 0
    is_passing = completion_rate >= 0.80 or total_blocks == 0
    
    # Si aprueba: 100%. Si no: 90% (pierde 10%)
    estimated_return_percent = 100 if is_passing else 90
    
    return {
        "has_contract": True,
        "total_blocks": total_blocks,
        "completed_blocks": completed_blocks,
        "failed_blocks": failed_blocks,
        "pending_blocks": total_blocks - completed_blocks - failed_blocks,
        "completion_rate": round(completion_rate, 4),
        "threshold": 0.80,
        "is_passing": is_passing,
        "estimated_return_percent": estimated_return_percent,
        "deposit_amount": deposit_amount,
        "mode": mode,
        "contract_week": contract_week
    }

@router.post("/settlement/sign", response_model=SettlementResponse)
async def sign_settlement(req: SettlementRequest):
    """
    Genera una firma EIP-712 para que el usuario pueda reclamar sus fondos
    del contrato HabitEscrow.
    """
    try:
        # 1. Validaciones Iniciales & Setup
        contract_address = os.getenv("HABIT_ESCROW_ADDRESS")
        if not contract_address:
            raise HTTPException(status_code=500, detail="Contract address not configured in backend")

        # --- WEI PROTOCOL: VALIDATION ---
        # Rechazar explícitamente cualquier cosa que parezca un decimal
        if req.deposit_amount and any(c in req.deposit_amount for c in ['.', ',']):
             raise HTTPException(
                status_code=400, 
                detail="Invalid format. Protocol requires atomic units (Wei/Satoshi) as integer strings. No decimals allowed."
            )

        # Convertir con seguridad
        try:
            deposit_amount = int(req.deposit_amount) if req.deposit_amount else 0
        except ValueError:
             raise HTTPException(status_code=400, detail="Invalid integer amount. Send Wei as string.")

        # 2. Validar lógica de negocio (Off-Chain)
        amount_to_return = await calculate_payout(req.user_address, req.week_id, deposit_amount)
        
        # 3. Configurar parámetros de seguridad
        deadline = int(time.time()) + 3600  # Firma válida por 1 hora
            
        # 4. Generar Firma
        signature = signer_service.generate_settlement_signature(
            user_address=req.user_address,
            week_id=req.week_id,
            amount_to_return=amount_to_return,
            deadline=deadline,
            contract_address=contract_address,
            chain_id=req.chain_id
        )
        
        return {
            "signature": signature,
            "amount_to_return": amount_to_return,
            "deadline": deadline,
            "user_address": req.user_address,
            "week_id": req.week_id
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error generando firma de liquidación: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/debug/settle", response_model=SettlementResponse)
async def debug_force_settle(req: SettlementRequest):
    """
    ENDPOINT DE DEBUG: Fuerza la liquidación inmediata.
    Ignora si la semana ha terminado. Útil para testing.
    """
    print(f"🧪 DEBUG: Forzando liquidación para {req.week_id} con deposito {req.deposit_amount}")
    return await sign_settlement(req)

@router.post("/settlement/confirm")
async def confirm_settlement(req: SettlementConfirmRequest):
    """Marca un contrato como liquidado en la base de datos tras confirmar transacción en blockchain."""
    result = await database.commitment_configs.update_one(
        {"user_address": req.user_address, "week_id": req.week_id},
        {"$set": {
            "status": "SETTLED",
            "settlement_tx_hash": req.tx_hash,
            "amount_returned": req.amount_returned
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Configuración no encontrada")
    return {"message": "Liquidación confirmada exitosamente"}
