import {
  ArrowLeftRight,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  type LucideProps,
} from 'lucide-react-native';
import type { EstadoCita } from '@/tema/tokens';

/** Icono de cada estado de cita (siempre junto a la palabra, nunca solo color). */
export function IconoEstado({ estado, ...props }: { estado: EstadoCita } & LucideProps) {
  switch (estado) {
    case 'pendiente':
      return <Clock {...props} />;
    case 'confirmada':
    case 'atendida':
      return <CircleCheck {...props} />;
    case 'cambio_propuesto':
      return <ArrowLeftRight {...props} />;
    case 'no_asistio':
      return <CircleMinus {...props} />;
    default:
      return <CircleX {...props} />;
  }
}
