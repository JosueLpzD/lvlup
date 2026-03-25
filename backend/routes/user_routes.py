from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from models.user import UserProfile, GameStateUpdate
from config.database import database

router = APIRouter(prefix="/users", tags=["Users & Identity"])

@router.get("/{wallet_address}", response_model=UserProfile)
async def get_or_create_user(wallet_address: str):
    """
    Obtiene el perfil del usuario. Si no existe, lo crea con nivel 1 (Upsert logic).
    """
    if not wallet_address or len(wallet_address) < 42:
        raise HTTPException(status_code=400, detail="Invalid wallet address")

    # Lowercase para consistencia
    wallet_address = wallet_address.lower()

    user_data = await database.gamification_profiles.find_one({"wallet_address": wallet_address})
    
    if user_data:
        user_data.pop("_id", None)
        return UserProfile(**user_data)
        
    # Si no existe, creamos el default
    new_user = UserProfile(wallet_address=wallet_address)
    new_user_dict = new_user.dict()
    
    await database.gamification_profiles.insert_one(new_user_dict)
    new_user_dict.pop("_id", None)
    
    return UserProfile(**new_user_dict)


@router.put("/{wallet_address}/state")
async def update_user_state(wallet_address: str, state_update: GameStateUpdate):
    """
    Actualiza silenciosamente el estado global del jugador (Stats, Hacks, Recompensas) en MongoDB.
    """
    wallet_address = wallet_address.lower()
    
    result = await database.gamification_profiles.update_one(
        {"wallet_address": wallet_address},
        {"$set": state_update.dict()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Usuario no encontrado. Asegúrate de hacer GET primero.")
        
    return {"message": "Estado de juego sincronizado correctamente"}
