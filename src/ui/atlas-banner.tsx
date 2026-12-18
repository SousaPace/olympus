import { Banner } from "./kit";

/** Same notice on every screen that administers ATLAS configuration from OLYMPUS. */
export function AtlasSourceBanner({ canEdit }: { canEdit: boolean }) {
  return (
    <Banner tone="info" compact>
      Fuente: ATLAS. Los cambios se aplican con las reglas y la auditoría de ATLAS (también quedan en la auditoría de OLYMPUS).
      {!canEdit && " Vista de solo lectura: necesitas el permiso atlas.config.manage y tener tu cuenta vinculada a un usuario de ATLAS."}
    </Banner>
  );
}
