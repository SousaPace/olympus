/**
 * Side navigation (docs/ARCHITECTURE.md §Navegación). Implemented modules carry the permission the
 * page itself checks on the server; the menu only mirrors it. Modules not built yet stay visible
 * with their roadmap phase and no link: nothing simulated, nothing hidden from the plan.
 */
import { P } from "@/domain/permissions";

export type NavItem =
  | { label: string; href: string; permission: string | null; ready: true }
  | { label: string; phase: string; ready: false };

export type NavGroup = { label: string; items: NavItem[] };

const soon = (label: string, phase: string): NavItem => ({ label, phase, ready: false });

export const NAV: NavGroup[] = [
  {
    label: "General",
    items: [
      { label: "Dashboard", href: "/", permission: null, ready: true },
      soon("Buscador universal", "F3"),
      soon("Notificaciones", "F7"),
      soon("Calidad de datos", "F7"),
    ],
  },
  {
    label: "Identidad y seguridad",
    items: [
      { label: "Usuarios", href: "/usuarios", permission: P.usersRead, ready: true },
      { label: "Roles", href: "/roles", permission: P.rolesRead, ready: true },
      { label: "Permisos", href: "/permisos", permission: P.permissionsRead, ready: true },
      { label: "Simulador de permisos", href: "/permisos/simulador", permission: P.permissionsSimulate, ready: true },
      { label: "Sesiones", href: "/sesiones", permission: P.sessionsRead, ready: true },
      { label: "Cuentas de ATLAS", href: "/cuentas-atlas", permission: P.usersRead, ready: true },
      soon("Dispositivos autorizados", "F7"),
    ],
  },
  {
    label: "Catálogos",
    items: [
      { label: "Números de parte", href: "/productos", permission: P.productsRead, ready: true },
      soon("Precios", "F3"),
      { label: "Procesos", href: "/procesos", permission: P.productsRead, ready: true },
      soon("Moldes", "F4"),
      { label: "Motivos", href: "/motivos", permission: P.productsRead, ready: true },
    ],
  },
  {
    label: "Producción",
    items: [
      soon("Shop Orders", "F4"),
      soon("Rutas (editor visual)", "F4"),
      { label: "Metas", href: "/metas", permission: P.productsRead, ready: true },
      { label: "Turnos", href: "/turnos", permission: P.productsRead, ready: true },
    ],
  },
  {
    label: "Planta",
    items: [soon("Áreas y estaciones", "F5"), soon("Máquinas", "F3"), soon("Ubicaciones y almacenes", "F5"), soon("Editor de plano", "F5")],
  },
  {
    label: "Trazabilidad",
    items: [soon("Cargas e inventario", "F6"), soon("Ajustes y excepciones", "F6"), soon("Etiquetas", "F6")],
  },
  {
    label: "Tecnología",
    items: [
      { label: "Aplicaciones", href: "/aplicaciones", permission: P.applicationsRead, ready: true },
      soon("Integraciones", "F7"),
      { label: "Impresión de etiquetas", href: "/impresion", permission: P.productsRead, ready: true },
      soon("Parámetros y feature flags", "F7"),
      soon("Monitoreo y respaldos", "F7"),
    ],
  },
  {
    label: "Inteligencia artificial",
    items: [soon("Bandeja, agentes y tareas", "F8"), soon("Memoria y decisiones", "F8")],
  },
  {
    label: "Auditoría",
    items: [{ label: "Actividad y cambios", href: "/auditoria", permission: P.auditRead, ready: true }],
  },
];
