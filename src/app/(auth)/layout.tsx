import { Marca } from "@/components/ui";
export default function L({ children }: { children: React.ReactNode }) {
  return <div className="auth"><section className="auth-l"><span className="brand"><Marca /></span><h1>Del SECOP a tu próximo contrato</h1>
    <div className="auth-hojas"><div><b>1</b><span>Recibe por correo los procesos que sí encajan con tu empresa.</span></div><div><b>2</b><span>Prepara la oferta con tus datos, logo y documentos ya listos.</span></div><div><b>3</b><span>Controla cierres, requisitos y resultados en un solo lugar.</span></div></div></section>
    <main className="auth-r">{children}</main></div>;
}
