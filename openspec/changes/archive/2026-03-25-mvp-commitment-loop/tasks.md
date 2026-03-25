## 1. Verificación de código

- [x] 1.1 StakingCard removido de page.tsx
- [x] 1.2 sonner instalado y Toaster en layout.tsx
- [x] 1.3 $LVLUP balance integrado en CharacterHUD
- [x] 1.4 Toasts en CommitmentCard (depósito, settlement, error)
- [x] 1.5 Toast en TimeBlockPlanner (handleComplete)

## 2. Validación end-to-end

- [ ] 2.1 Levantar backend y frontend, conectar wallet en Base Sepolia
- [ ] 2.2 Verificar CharacterHUD muestra ETH + $LVLUP + Oro
- [ ] 2.3 Depositar ETH en CommitmentCard → toast "¡Compromiso activado!"
- [ ] 2.4 Completar un TimeBlock → toast con nombre del hábito y progreso
- [ ] 2.5 Avanzar semana con DevTools → botón "Liquidar y Reclamar" visible
- [ ] 2.6 Ejecutar settlement → toast "¡Semana completada! 🏆"
- [ ] 2.7 Confirmar que no hay referencias a Staking en la UI

## 3. Publicar spec y archivar

- [ ] 3.1 Copiar spec a openspec/specs/mvp-commitment-loop/spec.md
- [ ] 3.2 Archivar change
