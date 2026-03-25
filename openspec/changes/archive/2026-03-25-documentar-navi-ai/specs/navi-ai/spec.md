## Purpose

Navi es el asistente AI de LvlUp, una hada de productividad con personalidad definida. Recibe mensajes del usuario con contexto de sus stats de juego y responde con frases motivacionales cortas en español usando Gemini 2.5 Flash Lite.

## Requirements

### Requirement: El usuario puede chatear con Navi enviando un mensaje y contexto
El sistema SHALL aceptar un mensaje de texto y contexto opcional de stats del usuario, y devolver una respuesta corta generada por Gemini.

#### Scenario: Chat exitoso con contexto
- **WHEN** el cliente hace POST a `/navi/chat` con `{message: "...", context: {level: 5, xp: 300}}`
- **THEN** el servidor devuelve `{response: "..."}` con una respuesta en español de máximo 2 frases cortas

#### Scenario: Chat exitoso sin contexto
- **WHEN** el cliente hace POST a `/navi/chat` con solo `{message: "..."}`
- **THEN** el servidor devuelve `{response: "..."}` sin información personalizada de stats

#### Scenario: API key no configurada
- **WHEN** `GEMINI_API_KEY` no está en el entorno
- **THEN** el endpoint devuelve `{response: "¡Hey! Necesito mi polvo de hadas (API Key) para pensar. ✨"}` en lugar de error HTTP

### Requirement: Navi responde con personalidad de hada motivacional
El sistema SHALL aplicar el system prompt de Navi en cada request, garantizando respuestas en español, con emojis mágicos, máximo 2 frases, y tono de compañera de aventuras.

#### Scenario: Celebración al completar tarea
- **WHEN** el mensaje indica que el usuario completó una tarea
- **THEN** Navi responde con celebración explícita y emojis como ✨, 🌟, 💪

#### Scenario: Empatía al eliminar tarea
- **WHEN** el mensaje indica que el usuario eliminó o falló una tarea
- **THEN** Navi responde con empatía y motivación para continuar

#### Scenario: Respuesta siempre en español
- **WHEN** cualquier mensaje es enviado
- **THEN** la respuesta de Navi está siempre en español, independientemente del idioma del mensaje
