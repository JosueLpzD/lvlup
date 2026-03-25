## Context

Navi es una hada asistente de productividad con personalidad definida. El backend expone un único endpoint `POST /navi/chat` que recibe el mensaje del usuario y su contexto de stats, y devuelve una respuesta corta generada por Gemini 2.5 Flash Lite.

## Goals / Non-Goals

**Goals:** Documentar el contrato de la API, la personalidad del personaje, y las decisiones de modelo.
**Non-Goals:** Cambiar el modelo o el sistema prompt.

## Decisions

### Gemini 2.5 Flash Lite como modelo
Respuestas rápidas y económicas. Navi responde en máximo 2 frases — no necesita un modelo grande.
**Por qué:** La latencia importa en un chat de productividad. Flash Lite es suficiente para respuestas motivacionales cortas.

### System prompt hardcodeado en el backend
La personalidad de Navi está en `SYSTEM_PROMPT` directamente en `navi_routes.py`.
**Por qué:** Navi tiene una identidad fija del producto. No es un chatbot genérico configurable por el usuario.

### Contexto opcional de stats
El frontend puede enviar `context: {level, xp, gold, ...}` para que Navi personalice la respuesta. Si no se envía, Navi responde sin contexto.
**Por qué:** Permite respuestas contextuales ("¡Casi llegas al nivel 5!") sin hacer el contexto obligatorio.

### Degradación silenciosa si falta API key
Si `GEMINI_API_KEY` no está configurada, el endpoint devuelve un mensaje de hada en lugar de un error HTTP 500.
**Por qué:** El juego no debe romperse si Navi no está disponible — es una feature complementaria, no crítica.

## Open Questions

- ¿Debería Navi tener memoria de la conversación (historial de mensajes)? Actualmente cada request es stateless.
