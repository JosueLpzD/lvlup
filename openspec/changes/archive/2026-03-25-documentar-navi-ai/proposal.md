## Why

Navi es el asistente AI de LvlUp, una hada de productividad alimentada por Gemini. El endpoint y la personalidad existen pero no están documentados formalmente. Esto importa porque el system prompt define el tono y las reglas de respuesta del producto.

## What Changes

Sin cambios de código. Documentación pura del sistema existente.

## Capabilities

### New Capabilities

- `navi-ai`: Asistente conversacional con personalidad de hada. Recibe mensajes del usuario con contexto de sus stats, llama a Gemini 2.5 Flash Lite, y responde en español en máximo 2 frases cortas celebrando logros y motivando al usuario.

### Modified Capabilities

*(ninguna)*

## Impact

- `backend/routes/navi_routes.py`
- `frontend/src/components/ai/NaviFairy`
