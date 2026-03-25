# CLAUDE.md — Backend

This file provides guidance to Claude Code when working inside the `backend/` directory.

## Stack

- **Framework:** FastAPI con Python 3.9+
- **Base de datos:** MongoDB con Motor (driver async)
- **Validación:** Pydantic v2
- **Blockchain:** eth-account + web3 para firmas criptográficas
- **IA:** Google Gemini (google-genai)

---

## Python — Estándares

- **SIEMPRE** usar type hints en parámetros y retornos de funciones.
- Usar `T | None` o `Optional[T]` para tipos nullables.
- **SIEMPRE** usar `async/await` para operaciones I/O (DB, HTTP, archivos). Nunca llamadas bloqueantes en funciones async.
- Usar `asyncio.gather()` para operaciones concurrentes.
- Documentar funciones públicas con docstring (descripción breve + Args si es complejo).

```python
async def calculate_reward(habit_id: str, multiplier: float = 1.0) -> int:
    """
    Calcula la recompensa por completar un hábito.

    Args:
        habit_id: ID único del hábito completado
        multiplier: Multiplicador de bonificación (default: 1.0)

    Returns:
        Cantidad de tokens a recompensar
    """
```

---

## FastAPI — Estructura de Routers

- **SIEMPRE** usar `APIRouter` para rutas modulares con prefijo y tags.
- Registrar routers nuevos en `main.py` con `app.include_router()`.
- **SIEMPRE** usar modelos Pydantic para request bodies y respuestas complejas.
- Usar `response_model` para documentación automática.
- Usar `HTTPException` para errores de API con status codes apropiados.
- Usar `Depends()` para lógica compartida (conexiones DB, auth, validación).

```python
# routes/example_routes.py
from fastapi import APIRouter, HTTPException
from models.example import ExampleCreate, ExampleResponse

router = APIRouter(prefix="/example", tags=["Example"])

@router.get("/{item_id}", response_model=ExampleResponse)
async def get_item(item_id: str):
    """Obtiene un item por ID."""
    item = await db.items.find_one({"_id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Item no encontrado")
    return item
```

### Workflow para un nuevo endpoint

1. Crear/modificar modelo Pydantic en `models/`
2. Agregar ruta en `routes/` (router existente o nuevo archivo)
3. Si es router nuevo, importar y registrar en `main.py`
4. Probar en `http://localhost:8000/docs`

---

## MongoDB — Motor Async

Conexión configurada en `config/database.py`. Variables: `MONGODB_URI` y `DB_NAME`.

Colecciones del proyecto:
- `rewards` — historial de recompensas blockchain
- `staking_sessions` — stakes activos e históricos
- `extra_lives` — sistema anti-penalización

```python
from bson import ObjectId

# Create
result = await db.collection.insert_one(data)
inserted_id = str(result.inserted_id)

# Read
doc = await db.collection.find_one({"_id": ObjectId(item_id)})
docs = await db.collection.find({"user_id": user_id}).limit(50).to_list(50)

# Update
result = await db.collection.update_one(
    {"_id": ObjectId(item_id)},
    {"$set": updates}
)

# Aggregation
pipeline = [
    {"$match": {"user_id": user_id}},
    {"$group": {"_id": "$habit_type", "count": {"$sum": 1}}}
]
stats = await db.collection.aggregate(pipeline).to_list(None)
```

---

## Blockchain — Firmas Criptográficas

El servicio `services/blockchain_signer.py` contiene un singleton `BlockchainSigner` que se inicializa al arrancar el servidor. Requiere `SIGNER_PRIVATE_KEY` en el `.env`.

Dos tipos de firma:

1. **`generate_claim_signature`** — keccak simple para reclamar recompensas de hábitos.
2. **`generate_settlement_signature`** — EIP-712 typed data para liquidar compromisos en `HabitEscrow`.

```python
# EIP-712 struct que debe coincidir EXACTAMENTE con el contrato Solidity:
# struct Settlement {
#     address user;
#     uint256 weekId;
#     uint256 amountToReturn;
#     uint256 deadline;
# }
```

**Reglas de seguridad:**
- **NUNCA** exponer la private key en logs, respuestas o código fuente.
- **SIEMPRE** cargar desde variable de entorno: `os.getenv("SIGNER_PRIVATE_KEY")`.
- **SIEMPRE** validar direcciones wallet con `Web3.is_address()` antes de firmar.
- Registrar nonces en la base de datos para prevenir replay attacks.

---

## Variables de entorno requeridas (`backend/.env`)

```
MONGODB_URI=mongodb://localhost:27017
DB_NAME=lvlup
SIGNER_PRIVATE_KEY=0x...
GEMINI_API_KEY=...
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
```

Copiar desde `backend/.env.example`.
