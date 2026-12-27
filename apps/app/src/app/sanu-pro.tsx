import { router } from 'expo-router';
import { Stethoscope, Store } from 'lucide-react-native';
import { CabeceraVolver } from '@/componentes/app';
import { Pantalla } from '@/componentes/base';
import { OpcionGrande } from '@/componentes/cristal';

/** Sanu Pro: qué tipo de cuenta de trabajo se quiere abrir. */
export default function SanuPro() {
  return (
    <Pantalla>
      <CabeceraVolver titulo="Sanu Pro" siNoHay="/inicio" />
      <OpcionGrande icono={Stethoscope} titulo="Soy profesional de salud" onPress={() => router.push('/registro-profesional')} />
      <OpcionGrande icono={Store} titulo="Tengo una clínica o negocio" onPress={() => router.push('/registro-negocio')} />
    </Pantalla>
  );
}
