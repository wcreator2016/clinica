/**
 * IDs públicos de Google y Facebook (no son secretos: viajan en la app).
 * Se configuran en apps/app/.env; ver docs/acceso-google-facebook.md.
 */
export const configSocial = {
  googleWeb: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  googleIos: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  facebook: process.env.EXPO_PUBLIC_FACEBOOK_APP_ID ?? '',
};

/** Resultado de pedir el token al proveedor: `null` si la persona cerró la ventana. */
export interface AccesoProveedor {
  disponible: boolean;
  iniciar: () => Promise<string | null>;
}
