import Link from "next/link";
import { SignIn, UserButton } from "@clerk/nextjs";
import { authConfigured } from "@/lib/admin-policy";
export default function SignInPage() {
  return (
    <main id="contenido" className="container information-page">
      <h1>Acceso de administración</h1>
      {authConfigured() ? (
        <>
          <UserButton />
          <SignIn
            routing="path"
            path="/admin/ingresar"
            forceRedirectUrl="/admin"
          />
        </>
      ) : (
        <p>
          El acceso al panel todavía no está disponible. Contactá al responsable
          de la tienda para habilitarlo.
        </p>
      )}
      <p>
        <Link href="/admin">Volver al panel</Link>
      </p>
    </main>
  );
}
