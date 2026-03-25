from fastapi import APIRouter, HTTPException
from config.database import database
from models.timeblock import TimeBlock
from typing import List
from bson import ObjectId
from datetime import datetime, timedelta

# Creamos el objeto router (nuestro mini-app)
timeblock_router = APIRouter()


# ============================================================
# ENDPOINT DE ESTADÍSTICAS - Datos para las gráficas de progreso
# ============================================================
@timeblock_router.get("/timeblocks/stats")
async def get_timeblock_stats(user_address: str):
    """
    Calcula estadísticas de los últimos 7 días para las gráficas de progreso.
    
    Analogía: Es como un reporte semanal de productividad.
    Por cada día, cuenta cuántas tareas planeaste y cuántas completaste.
    
    Retorna:
    - daily: lista de {date, total, completed} por cada día
    - weekly_total: total de bloques en la semana
    - weekly_completed: bloques completados en la semana
    - completion_rate: porcentaje de completados (0-100)
    - current_streak: días consecutivos con al menos 1 bloque completado
    """
    # 1. Generar las fechas de los últimos 7 días
    # Usamos una lista de strings en formato ISO "2026-02-12"
    today = datetime.now()
    dates = []
    for i in range(6, -1, -1):  # 6 días atrás hasta hoy
        d = today - timedelta(days=i)
        dates.append(d.strftime("%Y-%m-%d"))
    
    # 2. Traer TODOS los timeblocks de esos 7 días en una sola consulta
    # $in es como preguntar: "¿Tu fecha está en esta lista?"
    all_blocks = await database.timeblocks.find(
        {
            "user_address": user_address.lower(),
            "date": {"$in": dates}
        }
    ).to_list(500)
    
    # 3. Contar totales y completados por día
    # Creamos un diccionario para acumular contadores por fecha
    daily_stats = {}
    for date_str in dates:
        daily_stats[date_str] = {"date": date_str, "total": 0, "completed": 0}
    
    for block in all_blocks:
        date_key = block.get("date", "")
        if date_key in daily_stats:
            daily_stats[date_key]["total"] += 1
            if block.get("completed", False):
                daily_stats[date_key]["completed"] += 1
    
    # 4. Convertir a lista ordenada por fecha
    daily_list = [daily_stats[d] for d in dates]
    
    # 5. Calcular totales semanales
    weekly_total = sum(d["total"] for d in daily_list)
    weekly_completed = sum(d["completed"] for d in daily_list)
    
    # 6. Tasa de cumplimiento (evitar división por cero)
    completion_rate = round((weekly_completed / weekly_total) * 100) if weekly_total > 0 else 0
    
    # 7. Calcular racha: días consecutivos (desde hoy hacia atrás)
    #    con al menos 1 bloque completado
    current_streak = 0
    for day in reversed(daily_list):
        if day["completed"] > 0:
            current_streak += 1
        else:
            break  # Primera vez que no hay completados, se rompe la racha
    
    return {
        "daily": daily_list,
        "weekly_total": weekly_total,
        "weekly_completed": weekly_completed,
        "completion_rate": completion_rate,
        "current_streak": current_streak
    }

@timeblock_router.post("/timeblocks")
async def create_timeblock(block: TimeBlock):
    # 1. Convertir el modelo a diccionario
    block_dict = block.dict()
    if "user_address" in block_dict:
        block_dict["user_address"] = block_dict["user_address"].lower()
    
    # 2. Protección contra duplicados:
    # Si ya existe un bloque con el mismo usuario + fecha + hora inicio + hábito, no crear otro
    existing = await database.timeblocks.find_one({
        "user_address": block_dict["user_address"],
        "date": block_dict["date"],
        "start_time": block_dict["start_time"],
        "habit_id": block_dict["habit_id"]
    })
    if existing:
        # Devolver el existente en vez de crear duplicado
        return {"id": str(existing["_id"]), "message": "Bloque ya existente (no duplicado)"}
    
    # 3. Insertar en la base de datos
    result = await database.timeblocks.insert_one(block_dict)
    
    # 4. Confirmar éxito con el ID generado
    return {"id": str(result.inserted_id), "message": "Bloque creado"}

@timeblock_router.get("/timeblocks", response_model=List[TimeBlock])
async def get_timeblocks(user_address: str, date: str = None):
    """
    Obtiene timeblocks del usuario autenticado.
    Si se proporciona 'date', filtra por ese día (YYYY-MM-DD).
    Siempre filtra por user_address para aislamiento de datos.
    """
    # Siempre filtrar por propietario del bloque
    query: dict = {"user_address": user_address.lower()}
    if date:
        query["date"] = date

    # Buscar y mapear _id de Mongo al campo id del modelo
    blocks = await database.timeblocks.find(query).to_list(200)
    for block in blocks:
        block["id"] = str(block["_id"])
    return blocks

@timeblock_router.put("/timeblocks/{block_id}")
async def update_timeblock(block_id: str, user_address: str, completed: bool):
    """
    Marca un bloque de tiempo como completado (True) o pendiente (False)
    y verifica que pertenezca al usuario proporcionado.
    """
    # Validar que el ID es un ObjectId válido
    if not ObjectId.is_valid(block_id):
        raise HTTPException(status_code=400, detail="ID inválido")
        
    result = await database.timeblocks.update_one(
        {"_id": ObjectId(block_id), "user_address": user_address.lower()},
        {"$set": {"completed": completed}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Bloque no encontrado")
        
    return {"message": "Estado actualizado correctamente"}

@timeblock_router.put("/timeblocks/{block_id}/duration")
async def update_timeblock_duration(block_id: str, user_address: str, start_time: str, end_time: str):
    """
    Actualiza la hora de inicio y fin de un bloque de tiempo
    verificando que pertenece al usuario proporcionado.
    """
    if not ObjectId.is_valid(block_id):
        raise HTTPException(status_code=400, detail="ID inválido")
        
    result = await database.timeblocks.update_one(
        {"_id": ObjectId(block_id), "user_address": user_address.lower()},
        {"$set": {
            "start_time": start_time,
            "end_time": end_time
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Bloque no encontrado")
        
    return {"message": "Duración actualizada correctamente"}

@timeblock_router.delete("/timeblocks/{block_id}")
async def delete_timeblock(block_id: str, user_address: str):
    """
    Elimina un bloque de tiempo de la base de datos
    """
    if not ObjectId.is_valid(block_id):
        raise HTTPException(status_code=400, detail="ID inválido")
        
    result = await database.timeblocks.delete_one(
        {"_id": ObjectId(block_id), "user_address": user_address.lower()}
    )
    
    # 3. Verificar si se borró algo
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Bloque no encontrado")
        
    return {"message": "Bloque eliminado correctamente"}


@timeblock_router.put("/timeblocks/mark-failed")
async def mark_failed_blocks(user_address: str, date: str):
    """
    Marca como 'failed' TODOS los bloques que NO fueron completados para ese día.
    Se llama cuando el usuario avanza de día (el día anterior "cierra").
    
    Analogía: Es como cuando el profesor pasa lista al final de clase.
    Los que no vinieron se marcan como ausentes.
    """
    result = await database.timeblocks.update_many(
        {
            "user_address": user_address.lower(),
            "date": date,
            "completed": False,     # Solo los que NO completaron
            "failed": {"$ne": True}  # Que no estén ya marcados
        },
        {"$set": {"failed": True}}
    )
    
    return {
        "marked_failed": result.modified_count,
        "message": f"{result.modified_count} bloques marcados como fallados para {date}"
    }