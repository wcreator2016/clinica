import {
  ArrowLeftRight,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  type LucideIcon,
} from 'lucide-react-native';
import type { EstadoCita } from '@/tema/tokens';

export function iconoEstado(estado: EstadoCita): LucideIcon {
  switch (estado) {
    case 'pendiente':
      return Clock;
    case 'confirmada':
    case 'atendida':
      return CircleCheck;
    case 'cambio_propuesto':
      return ArrowLeftRight;
    case 'no_asistio':
      return CircleMinus;
    default:
      return CircleX;
  }
}
