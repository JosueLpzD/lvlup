# Backend Standards — LvlUp

Stack: FastAPI · Python 3.9+ · MongoDB (Motor async) · Pydantic v2 · eth-account · Google Gemini

> Estos estándares son obligatorios. Léelos antes de escribir cualquier código backend.

---

## Python — Estándares Generales

- **SIEMPRE** usar type hints en parámetros y retornos de todas las funciones.
- Usar `T | None` o `Optional[T]` para tipos nullables.
- **SIEMPRE** usar `async/await` para operaciones I/O (DB, HTTP, archivos). Nunca llamadas bloqueantes en funciones async.
- Usar `asyncio.gather()` para operaciones concurrentes independientes.
- Documentar funciones públicas con docstring (descripción breve + `Args` si es complejo).
- English only en código. Comentarios y docstrings en inglés.

```python
async def calculate_reward(habit_id: str, multiplier: float = 1.0) -> int:
    """
    Calculate the reward for completing a habit.

    Args:
        habit_id: Unique ID of the completed habit
        multiplier: Bonus multiplier (default: 1.0)

    Returns:
        Token amount to reward
    """
```

## FastAPI — Estructura de Routers

- Entry point `backend/main.py` solo registra routers — sin lógica de negocio.
- **SIEMPRE** usar `APIRouter` con prefijo y tags para rutas modulares.
- Los route handlers son delgados: validan input, llaman un servicio, retornan output. La lógica de negocio va en `services/`.
- **SIEMPRE** usar modelos Pydantic en `response_model` para documentación automática.
- Usar `HTTPException` para todos los errores de API con status codes correctos.
- Usar `Depends()` para lógica compartida (conexiones DB, auth, validación).

```python
# routes/example_routes.py
from fastapi import APIRouter, HTTPException
from models.example import ExampleCreate, ExampleResponse

router = APIRouter(prefix="/example", tags=["Example"])

@router.get("/{item_id}", response_model=ExampleResponse)
async def get_item(item_id: str):
    """Get an item by ID."""
    item = await db.items.find_one({"_id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item
```

### Workflow para un nuevo endpoint

1. Crear/modificar modelo Pydantic en `models/`
2. Agregar ruta en `routes/` (router existente o nuevo archivo `{domain}_routes.py`)
3. Si es router nuevo, importar y registrar en `main.py`
4. Verificar en `http://localhost:8000/docs`

## Pydantic v2

- Definir modelos de request y response en `backend/models/`.
- Usar `model_validator` para validaciones cross-field.
- **NUNCA** retornar documentos crudos de MongoDB — siempre serializar via Pydantic.
- Usar `Field(...)` para documentar campos con descripción y ejemplos.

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

# Read one
doc = await db.collection.find_one({"_id": ObjectId(item_id)})

# Read many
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

- Nunca hardcodear nombres de colecciones — definirlos como constantes en el módulo que los usa.
- No construir query strings crudos — usar la API de dicts de Motor.

## Blockchain — Firmas Criptográficas

El singleton `BlockchainSigner` vive en `backend/services/blockchain_signer.py` y se inicializa al arrancar. Requiere `SIGNER_PRIVATE_KEY` en `.env`.

Dos tipos de firma:

1. **`generate_claim_signature`** — keccak simple para reclamar recompensas de hábitos.
2. **`generate_settlement_signature`** — EIP-712 typed data para liquidar compromisos en `HabitEscrow`.

```python
# El struct EIP-712 debe coincidir EXACTAMENTE con el contrato Solidity:
# struct Settlement {
#     address user;
#     uint256 weekId;
#     uint256 amountToReturn;
#     uint256 deadline;
# }
```

**Reglas de seguridad:**
- **NUNCA** exponer la private key en logs, respuestas API o código fuente.
- **SIEMPRE** cargar desde env: `os.getenv("SIGNER_PRIVATE_KEY")`.
- **SIEMPRE** validar direcciones wallet con `Web3.is_address()` antes de firmar.
- Registrar nonces usados en DB para prevenir replay attacks.

## Error Handling

- `HTTPException(status_code=..., detail="...")` para todos los errores de API.
- Loguear excepciones inesperadas con traceback completo antes de re-lanzar.
- **NUNCA** silenciar excepciones con `except: pass`.

## Variables de entorno requeridas (`backend/.env`)

```
MONGODB_URI=mongodb://localhost:27017
DB_NAME=lvlup
SIGNER_PRIVATE_KEY=0x...
GEMINI_API_KEY=...
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
```

Nunca hardcodear estos valores. Cargar via `python-dotenv`.

## Convenciones de nombres

| Tipo | Convención |
|---|---|
| Routers | `{domain}_routes.py` |
| Modelos | `{domain}_models.py` o `{domain}.py` en `models/` |
| Servicios | `{domain}_service.py` o `{domain}.py` en `services/` |
| Tests | `test_{domain}.py` en `tests/` |
