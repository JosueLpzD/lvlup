from pydantic import BaseModel, Field
from typing import Dict, Optional
from typing import List

class UserAttributes(BaseModel):
    strength: int = 0
    intellect: int = 0
    spirit: int = 0
    vitality: int = 0

class UserStats(BaseModel):
    level: int = 1
    totalXP: int = 0
    gold: int = 0
    attributes: UserAttributes = Field(default_factory=UserAttributes)

class User(BaseModel):
    name: str = "Jugador"
    avatar: Optional[str] = None
    stats: UserStats = Field(default_factory=UserStats)

class Habit(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    emoji: Optional[str] = "🎯"
    attribute: str
    difficulty: str
    xpValue: int
    completedDates: List[str] = []
    streak: int = 0
    isDaily: bool = True

class Reward(BaseModel):
    id: str
    title: str
    cost: int
    emoji: str
    purchased: bool = False

class HistoryEntry(BaseModel):
    date: str
    xpGained: int
    habitsCompleted: List[str] = []

class UserProfile(BaseModel):
    wallet_address: str
    user: User = Field(default_factory=User)
    habits: List[Habit] = []
    rewards: List[Reward] = []
    history: List[HistoryEntry] = []
    
class GameStateUpdate(BaseModel):
    user: User
    habits: List[Habit]
    rewards: List[Reward]
    history: List[HistoryEntry]
