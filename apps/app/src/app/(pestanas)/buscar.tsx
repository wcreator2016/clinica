import { Search, Stethoscope, WifiOff, X } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Aviso, Boton, Cargando, Pantalla, Texto } from '@/componentes/base';
import { TarjetaClinica, TarjetaLugar } from '@/componentes/directorio/tarjetas';
import { FilaMedico } from '@/componentes/tarjeta-medico';
import type { AreaSalud } from '@/api/cliente';
import { AREAS_BUSCADOR, resumenDirectorio, useDirectorio, type Vista, vistas } from '@/datos/directorio';
import { useTasa } from '@/datos/tasa';
import { colores, espacios, fuentes, radios, sombras, tipografia } from '@/tema/tokens';

/** Directorio de la app móvil: título grande, pestañas en chips y filas compactas (DESIGN.md). */
export default function Inicio() {
  const [vista, setVista] = useState<Vista>('medicos');
  const [q, setQ] = useState('');
  const [profesion, setProfesion] = useState<string | null>(null);
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [aDomicilio, setADomicilio] = useState(false);
  // Área (Consultas, Terapias…) en profesionales; en Diagnóstico, laboratorios o centros de imagen.
  const [area, setArea] = useState<AreaSalud | null>(null);
  const [diagnostico, setDiagnostico] = useState<'laboratorio' | 'imagen' | null>(null);
  const d = useDirectorio(vista, { q, profesion, area, especialidad, ciudad: null, aDomicilio, diagnostico });
  const profesionElegida = d.profesiones.find((p) => p.slug === profesion) ?? null;
  const profesionesVisibles = area ? d.profesiones.filter((p) => p.area === area) : d.profesiones;
  const elegirProfesion = (p: string | null) => {
    setProfesion(p);
    setEspecialidad(null);
  };
  const elegirArea = (a: AreaSalud | null) => {
    setArea(a);
    elegirProfesion(null);
  };
  const elegirVista = (v: Vista) => {
    setVista(v);
    elegirArea(null);
    setDiagnostico(null);
  };
  const tasa = useTasa();
  const lista = vista === 'medicos' ? d.medicos : vista === 'clinicas' ? d.clinicas : d.lugares;

  const Chip = ({ activo, texto, onPress }: { activo: boolean; texto: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      style={[estilos.chip, activo && estilos.chipActivo]}>
      <Texto variante="cuerpoSm" color={activo ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
        {texto}
      </Texto>
    </Pressable>
  );

  return (
    <Pantalla>
      <View style={{ gap: 2, marginTop: espacios.sm }}>
        <Texto variante="display" accessibilityRole="header">
          Buscar
        </Texto>
        <Texto variante="cuerpoSm" color={colores.tenue}>
          {resumenDirectorio(vista, lista?.length ?? null, 0, profesionElegida, diagnostico) ||
            'Profesionales de salud, clínicas, farmacias, laboratorios y centros de imagen'}
        </Texto>
      </View>

      <View style={estilos.buscador}>
        <Search size={20} color={colores.tenue} strokeWidth={1.9} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={vista === 'medicos' ? 'Nombre, profesión o servicio' : 'Nombre'}
          placeholderTextColor={colores.tenue}
          accessibilityLabel="Buscar en el directorio"
          returnKeyType="search"
          style={estilos.entrada}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={12}>
            <X size={20} color={colores.tenue} strokeWidth={1.9} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {vistas.map((v) => (
          <Chip key={v.id} activo={v.id === vista} texto={v.titulo} onPress={() => elegirVista(v.id)} />
        ))}
      </ScrollView>

      {vista === 'medicos' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {([null, ...(Object.keys(AREAS_BUSCADOR) as AreaSalud[])] as (AreaSalud | null)[]).map((a) => (
            <Chip key={a ?? 'todas'} activo={area === a} texto={a ? (AREAS_BUSCADOR[a] as string) : 'Todas'} onPress={() => elegirArea(a)} />
          ))}
        </ScrollView>
      ) : null}

      {vista === 'laboratorios' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(
            [
              [null, 'Todos'],
              ['laboratorio', 'Laboratorios'],
              ['imagen', 'Rayos X y ecografía'],
            ] as const
          ).map(([t, texto]) => (
            <Chip key={t ?? 'todos'} activo={diagnostico === t} texto={texto} onPress={() => setDiagnostico(t)} />
          ))}
        </ScrollView>
      ) : null}

      {vista === 'medicos' && profesionesVisibles.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Pressable
            onPress={() => setADomicilio((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ selected: aDomicilio }}
            style={[estilos.chipSuave, aDomicilio && { backgroundColor: colores.relleno, borderColor: colores.relleno }]}>
            <Texto variante="cuerpoSm" color={aDomicilio ? colores.sobreTinta : colores.tinta} style={{ fontFamily: fuentes.semi }}>
              A domicilio
            </Texto>
          </Pressable>
          {[{ slug: null, plural: 'Todos' }, ...(profesionesVisibles.length > 1 ? profesionesVisibles : [])].map((p) => {
            const activo = profesion === p.slug;
            return (
              <Pressable
                key={p.slug ?? 'todos'}
                onPress={() => elegirProfesion(p.slug)}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                style={[estilos.chipSuave, activo && { backgroundColor: colores.agua, borderColor: colores.agua }]}>
                <Texto variante="cuerpoSm" color={activo ? colores.sobreAgua : undefined} style={{ fontFamily: fuentes.semi }}>
                  {p.plural}
                </Texto>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Los servicios, solo con una profesión elegida: sin ella serían demasiados chips. */}
      {vista === 'medicos' && profesion && d.especialidades.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[{ id: null, nombre: 'Todas' }, ...d.especialidades].map((e) => {
            const activo = especialidad === e.id;
            return (
              <Pressable
                key={e.id ?? 'todas'}
                onPress={() => setEspecialidad(e.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                style={[estilos.chipSuave, activo && { backgroundColor: colores.agua, borderColor: colores.agua }]}>
                <Texto variante="cuerpoSm" color={activo ? colores.sobreAgua : undefined}>
                  {e.nombre}
                </Texto>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {d.error ? (
        <Aviso
          icono={WifiOff}
          titulo="No pudimos cargar el directorio"
          texto={d.error}
          accion={<Boton titulo="Reintentar" variante="secundario" onPress={() => void d.recargar()} />}
        />
      ) : d.cargando || lista === null ? (
        <Cargando />
      ) : lista.length === 0 ? (
        <Aviso
          icono={Stethoscope}
          titulo={
            d.busquedaAplicada || especialidad || profesion || area || diagnostico || aDomicilio
              ? 'Sin resultados'
              : 'Todavía no hay resultados aquí'
          }
          texto={
            d.busquedaAplicada || especialidad || profesion || area || diagnostico || aDomicilio
              ? 'Prueba con otro nombre, profesión o especialidad.'
              : 'Aquí aparecerán los perfiles aprobados del directorio.'
          }
        />
      ) : (
        <View style={estilos.grupo}>
          {vista === 'medicos'
            ? d.medicos?.map((m, i) => (
                <Fragment key={m.medicoId}>
                  {i > 0 ? <View style={estilos.separador} /> : null}
                  <FilaMedico medico={m} tasa={tasa} />
                </Fragment>
              ))
            : vista === 'clinicas'
              ? d.clinicas?.map((c, i) => (
                  <Fragment key={c.slug}>
                    {i > 0 ? <View style={estilos.separador} /> : null}
                    <TarjetaClinica clinica={c} compacta />
                  </Fragment>
                ))
              : d.lugares?.map((l, i) => (
                  <Fragment key={l.slug}>
                    {i > 0 ? <View style={estilos.separador} /> : null}
                    <TarjetaLugar lugar={l} compacta />
                  </Fragment>
                ))}
        </View>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  buscador: {
    minHeight: 52,
    borderRadius: radios.md,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: espacios.md,
  },
  entrada: { flex: 1, minHeight: 50, ...tipografia.cuerpo, color: colores.tinta },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: radios.completo,
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.linea,
    justifyContent: 'center',
  },
  chipActivo: { backgroundColor: colores.relleno, borderColor: colores.relleno },
  chipSuave: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radios.sm,
    borderWidth: 1,
    borderColor: colores.linea,
    backgroundColor: colores.superficie,
    justifyContent: 'center',
  },
  grupo: { borderRadius: radios.lg, overflow: 'hidden', backgroundColor: colores.superficie, ...sombras.tarjeta },
  separador: { height: 1, backgroundColor: colores.linea, marginLeft: 80 },
});
