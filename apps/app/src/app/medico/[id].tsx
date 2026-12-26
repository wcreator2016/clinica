import { router, useLocalSearchParams } from 'expo-router';
import { CalendarCheck2, CalendarDays, CalendarX, Check, ChevronDown, ChevronUp, House, MapPin, Navigation, PencilLine, UserRoundX, WifiOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PerfilMedico } from '@/api/cliente';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, Texto } from '@/componentes/base';
import { OpcionGrande, Pase, Retrato, TINTA_PASE, Volver } from '@/componentes/cristal';
import { DireccionDomicilioNativa } from '@/componentes/medico/direccion-domicilio';
import { conPunto } from '@/datos/mis-citas';
import { horaVecina } from '@/datos/pedir-logica';
import { useReservaMedico } from '@/datos/reserva-medico';
import { useSesion } from '@/sesion/sesion';
import { colores, espacios } from '@/tema/tokens';
import { diaHablado, formatoFechaHora, horaHablada } from '@/util/fechas';
import { precioHablado } from '@/util/precio';
import { abrirRuta } from '@/util/ruta';

/** Elegir la hora y reservar, sin iniciar sesión hasta el final. La web tiene su propia ficha. */
export default function PerfilMedicoPantalla() {
  // `mc` y `hora` llegan al volver del acceso: la hora que la persona eligió antes de entrar.
  const { id, mc, hora } = useLocalSearchParams<{ id: string; mc?: string; hora?: string }>();
  const r = useReservaMedico(id, mc, hora);
  const { usuario } = useSesion();
  const [abierto, setAbierto] = useState<'dias' | 'lugares' | null>(null);
  const [conMotivo, setConMotivo] = useState(false);
  const { perfil, consultorio, turnos } = r;

  if (perfil.error) {
    const noExiste = perfil.error.includes('directorio');
    return (
      <Pantalla>
        <Volver />
        <Aviso
          icono={noExiste ? UserRoundX : WifiOff}
          titulo={noExiste ? 'Ya no está en Sanu' : 'No pudimos cargar sus horas'}
          texto={perfil.error}
          accion={noExiste ? <Boton titulo="Buscar a otro" onPress={() => router.replace('/pedir')} /> : <Boton titulo="Intentar otra vez" onPress={() => perfil.recargar()} />}
        />
      </Pantalla>
    );
  }
  if (!perfil.datos) {
    return (
      <Pantalla>
        <Volver />
        <Cargando />
      </Pantalla>
    );
  }
  const medico = perfil.datos;

  if (r.hecha) {
    const lista = r.hecha.estado === 'confirmada';
    const h = horaHablada(r.hecha.inicio);
    const lugar = r.aDomicilio
      ? `En tu casa: ${r.direcciones?.find((d) => d.id === r.direccionId)?.nombre ?? 'tu dirección'}`
      : [consultorio?.nombre, consultorio?.ciudad].filter(Boolean).join(', ');
    const nombre = usuario?.nombre.split(' ')[0];
    return (
      <Pantalla
        pie={
          <View style={{ gap: 12 }}>
            {!r.aDomicilio && consultorio ? <Boton titulo="Cómo llegar" icono={Navigation} onPress={() => abrirRuta(consultorio.lat, consultorio.lng)} /> : null}
            <Boton titulo="Volver al inicio" variante={r.aDomicilio ? 'primario' : 'secundario'} onPress={() => router.dismissTo('/inicio')} />
          </View>
        }>
        <View style={{ alignItems: 'center', gap: espacios.md, marginTop: espacios.lg }}>
          <Retrato icono={Check} tamano={104} />
          <Texto variante="display" accessibilityRole="header" accessibilityLiveRegion="assertive" style={estilos.centro}>
            {lista ? `¡Listo${nombre ? `, ${nombre}` : ''}!` : 'Solicitud enviada'}
          </Texto>
          <Texto variante="cuerpo" color={colores.tenue} style={estilos.centro}>
            {lista ? 'Tu cita está confirmada. Te avisaremos antes.' : conPunto(`Te confirmará antes del ${formatoFechaHora(r.hecha.venceEn as string)}`)}
          </Texto>
        </View>
        <Pase>
          <Texto variante="display" color={TINTA_PASE}>
            {diaHablado(r.hecha.inicio)}
          </Texto>
          <Texto variante="titulo" color={TINTA_PASE}>
            {h.reloj} {h.parte}
          </Texto>
          <Texto variante="cuerpo" color={TINTA_PASE} style={{ marginTop: 14 }}>
            {medico.nombre}
          </Texto>
          <Texto variante="cuerpo" color={TINTA_PASE}>
            {lugar}
          </Texto>
        </Pase>
      </Pantalla>
    );
  }

  const actual = r.elegido ?? turnos?.[0] ?? null;
  const antes = horaVecina(turnos ?? [], actual, -1);
  const despues = horaVecina(turnos ?? [], actual, 1);
  const h = actual ? horaHablada(actual.inicio) : null;
  const flexible = actual?.tipo === 'flexible';

  return (
    <Pantalla
      pie={
        actual ? (
          <View style={{ gap: 10 }}>
            {r.horaPerdida || r.error ? (
              <Texto variante="cuerpo" color={colores.error} accessibilityLiveRegion="polite" style={estilos.centro}>
                {r.error ?? 'La hora que elegiste ya no está libre. Elige otra, por favor.'}
              </Texto>
            ) : null}
            <Boton
              titulo={r.fueraDeZona ? 'Elige otra dirección' : !r.token ? 'Entrar y reservar' : flexible ? 'Pedir esta hora' : 'Reservar'}
              icono={CalendarCheck2}
              cargando={r.enviando}
              desactivado={r.fueraDeZona}
              onPress={() => void r.reservarHora(actual)}
              style={{ minHeight: 86, borderRadius: 32 }}
              etiquetaAccesible={h ? `Reservar ${diaHablado(actual.inicio)} a las ${h.reloj} ${h.parte}` : undefined}
            />
          </View>
        ) : undefined
      }>
      <Volver />
      <Texto variante="display" accessibilityRole="header">
        ¿A qué hora?
      </Texto>
      <Texto variante="cuerpo" color={colores.tenue}>
        {`Con ${medico.nombre}`}
      </Texto>

      {r.errorHoras ? (
        <Aviso icono={WifiOff} titulo="No pudimos cargar las horas" texto={r.errorHoras} accion={<Boton titulo="Intentar otra vez" onPress={() => void r.cargarHoras()} />} />
      ) : turnos === null ? (
        <Cargando />
      ) : !actual || !h ? (
        <Aviso icono={CalendarX} titulo="No tiene horas libres" texto="Mira otro lugar donde atienda o elige a otro profesional." accion={<Boton titulo="Buscar a otro" onPress={() => router.replace('/pedir')} />} />
      ) : (
        <>
          {/* Sin más horas, el botón queda apagado en su sitio: que no se muevan los demás. */}
          <Boton titulo="Más temprano" icono={ChevronUp} variante="secundario" desactivado={!antes} onPress={() => antes && r.elegirHora(antes)} />
          <Pase style={{ alignItems: 'center' }}>
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${diaHablado(actual.inicio)}, ${h.reloj} ${h.parte}`} style={{ alignItems: 'center' }}>
              <Texto variante="subtitulo" color={TINTA_PASE}>
                {diaHablado(actual.inicio)}
              </Texto>
              <Texto variante="display" color={TINTA_PASE} style={estilos.reloj}>
                {h.reloj}
              </Texto>
              <Texto variante="subtitulo" color={TINTA_PASE}>
                {h.parte}
              </Texto>
            </View>
          </Pase>
          <Boton titulo="Más tarde" icono={ChevronDown} variante="secundario" desactivado={!despues} onPress={() => despues && r.elegirHora(despues)} />
          {flexible ? (
            <Texto variante="cuerpoSm" color={colores.tenue} style={estilos.centro}>
              Esta hora la confirma el profesional.
            </Texto>
          ) : null}
          {r.dias.length > 1 ? (
            <Boton titulo={abierto === 'dias' ? 'Cerrar los días' : 'Cambiar de día'} icono={CalendarDays} variante="secundario" onPress={() => setAbierto(abierto === 'dias' ? null : 'dias')} />
          ) : null}
          {abierto === 'dias'
            ? r.dias.map(([k, lista]) => (
                <OpcionGrande
                  key={k}
                  titulo={diaHablado(lista[0].inicio)}
                  detalle={lista.length === 1 ? '1 hora libre' : `${lista.length} horas libres`}
                  elegida={lista.some((t) => t.inicio === actual.inicio)}
                  onPress={() => {
                    r.elegirDia(k);
                    r.elegirHora(lista[0]);
                    setAbierto(null);
                  }}
                />
              ))
            : null}
        </>
      )}

      {r.aDomicilio && actual ? (
        <View style={{ gap: espacios.sm }}>
          <Texto variante="subtitulo" accessibilityRole="header">
            ¿Dónde te atienden?
          </Texto>
          <DireccionDomicilioNativa
            conSesion={!!r.token}
            direcciones={r.direcciones}
            errorCarga={r.errorDirecciones}
            onReintentar={r.reintentarDirecciones}
            elegida={r.direccionId}
            onElegir={r.elegirDireccion}
            onAgregar={r.agregarDireccion}
            zona={consultorio}
            ciudad={consultorio?.ciudad ?? null}
          />
        </View>
      ) : null}

      {consultorio ? (
        <Tarjeta style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {r.aDomicilio ? <House size={28} color={colores.tinta} strokeWidth={2} /> : <MapPin size={28} color={colores.tinta} strokeWidth={2} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="encabezado">{r.aDomicilio ? 'Va a tu casa' : consultorio.nombre}</Texto>
              <Texto variante="cuerpoSm" color={colores.tenue}>
                {consultorio.direccion}
              </Texto>
              <Texto variante="cuerpo">{precioHablado(consultorio.precioUsd, r.tasa)}</Texto>
            </View>
          </View>
          {r.aDomicilio ? null : <Boton titulo="Cómo llegar" icono={Navigation} variante="secundario" compacto onPress={() => abrirRuta(consultorio.lat, consultorio.lng)} />}
          {medico.consultorios.length > 1 ? (
            <Boton titulo={abierto === 'lugares' ? 'Cerrar los lugares' : 'Atiende en otros lugares'} variante="secundario" compacto onPress={() => setAbierto(abierto === 'lugares' ? null : 'lugares')} />
          ) : null}
        </Tarjeta>
      ) : null}
      {abierto === 'lugares'
        ? medico.consultorios.map((c) => (
            <OpcionGrande
              key={c.medicoConsultorioId}
              icono={c.modalidad === 'domicilio' ? House : MapPin}
              titulo={c.modalidad === 'domicilio' ? 'En tu casa' : c.nombre}
              detalle={`${[c.ciudad, precioHablado(c.precioUsd, r.tasa)].filter(Boolean).join('. ')}`}
              elegida={c.medicoConsultorioId === r.mcId}
              onPress={() => {
                r.elegirConsultorio(c.medicoConsultorioId);
                setAbierto(null);
              }}
            />
          ))
        : null}

      {actual ? (
        conMotivo || r.motivo ? (
          <Campo
            etiqueta="¿Por qué vas? (opcional)"
            ayuda="Si la cita es para otra persona, escribe su nombre."
            value={r.motivo}
            onChangeText={r.setMotivo}
            maxLength={500}
            multiline
          />
        ) : (
          <Boton titulo="Contarle por qué voy" icono={PencilLine} variante="secundario" compacto onPress={() => setConMotivo(true)} />
        )
      ) : null}

      <SobreMedico medico={medico} />
    </Pantalla>
  );
}

function SobreMedico({ medico }: { medico: PerfilMedico }) {
  return (
    <Tarjeta style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Retrato nombre={medico.nombre} tamano={72} />
        <View style={{ flex: 1 }}>
          <Texto variante="encabezado">{medico.nombre}</Texto>
          <Texto variante="cuerpoSm" color={colores.tenue}>
            {medico.especialidades.length > 0 ? medico.especialidades.join(', ') : medico.profesion}
          </Texto>
        </View>
      </View>
      {medico.presentacion ? <Texto variante="cuerpo">{medico.presentacion}</Texto> : null}
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  centro: { textAlign: 'center' },
  reloj: { fontSize: 84, lineHeight: 92, letterSpacing: -2.5 },
});
