# OLYMPUS

Administración, gobernanza y orquestación del ecosistema industrial de Orion Castings.
**OLYMPUS administra · ATLAS rastrea · ARGOS visualiza.**

Estado: hito 1 (fundación). Ver [docs/CHANGELOG.md](docs/CHANGELOG.md) y [docs/ROADMAP.md](docs/ROADMAP.md).

```
pnpm install
pnpm db:migrate                       # migraciones en la BD olympus
pnpm user:bootstrap --username <u> --first "<nombre>" --last "<apellidos>"   # solo la primera vez
pnpm dev                              # http://localhost:3002
pnpm check                            # lint + typecheck + pruebas
```

| Documento | Contenido |
|---|---|
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Capas, flujo de una operación, modelo de datos |
| [PERMISSIONS](docs/PERMISSIONS.md) | Modelo RBAC, precedencia, anti-escalamiento |
| [SECURITY](docs/SECURITY.md) | Controles implementados y pendientes |
| [DATA_OWNERSHIP](docs/DATA_OWNERSHIP.md) | Fuente oficial y dueño de cada entidad |
| [MIGRATION_INVENTORY](docs/MIGRATION_INVENTORY.md) | Funciones administrativas de ATLAS y ARGOS por migrar |
| [INTEGRATIONS](docs/INTEGRATIONS.md) | Integraciones existentes (Symphony, ERP, Eficiencia…) |
| [API_CONTRACTS](docs/API_CONTRACTS.md) | Contratos implementados y propuestos |
| [DECISIONS](docs/DECISIONS.md) | ADR y decisiones pendientes del dueño |
| [KNOWN_ISSUES](docs/KNOWN_ISSUES.md) | Problemas conocidos |
| [TESTING](docs/TESTING.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [AGENTS](docs/AGENTS.md) | Pruebas, entorno, tareas delegables |
