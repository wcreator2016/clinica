import { PaginaLegal } from '@/componentes/web/pagina-legal';
import { PRIVACIDAD } from '@/datos/legal';

export default function Privacidad() {
  return <PaginaLegal documento={PRIVACIDAD} />;
}
