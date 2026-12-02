import { z } from "zod";

export const checkoutNameSchema = z.string().trim().min(3, "Ingresá tu nombre y apellido.").max(120)
  .regex(/^[\p{L}\p{M}]+(?: +[\p{L}\p{M}]+)+$/u, "Ingresá nombre y apellido usando solo letras y espacios.")
  .transform((value) => value.replace(/ +/g, " "));
export const checkoutDniSchema = z.string().regex(/^\d{7,8}$/, "Ingresá un DNI de 7 u 8 dígitos, sin puntos ni espacios.");
export const checkoutEmailSchema = z.string().trim().min(1, "Ingresá tu email.")
  .pipe(z.email("Ingresá un email válido, por ejemplo nombre@gmail.com.").max(254))
  .transform((value) => value.toLowerCase());
