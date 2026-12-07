import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTracker } from 'meteor/react-meteor-data';
import { Materias, Preguntas, Salas, Resultados, Jugadores } from '../api/colecciones';

const revolver = (arr) => [...arr].sort(() => Math.random() - 0.5);
const COLORES = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#3b82f6','#a855f7','#ec4899'];
const EMOJIS = ['📚','🧮','🌍','🔬','📖','🎨','⚽','💻','🎵','🧬','🏛️','🌋','🚀','🧠'];

export function App() {
  const [pantalla, setPantalla] = useState('inicio'); // inicio | crear | jugar | lobby | juego | resultado
  const [tab, setTab] = useState('jugar'); // jugar | materias | preguntas | ranking
  const [nombre, setNombre] = useState(localStorage.getItem('eduquiz_nombre') || '');
  const [avatar, setAvatar] = useState(localStorage.getItem('eduquiz_avatar') || '🦊');
  const [codigoSala, setCodigoSala] = useState('');
  const [miSala, setMiSala] = useState(null);
  const [materiasSel, setMateriasSel] = useState([]);
  const [modo, setModo] = useState('normal'); // normal | contrarreloj | supervivencia
  const [mezclar, setMezclar] = useState(true);
  const [preguntaActual, setPreguntaActual] = useState(0);
  const [puntos, setPuntos] = useState(0);
  const [racha, setRacha] = useState(0);
  const [mejorRacha, setMejorRacha] = useState(0);
  const [correctas, setCorrectas] = useState(0);
  const [tiempo, setTiempo] = useState(20);
  const [feedback, setFeedback] = useState(null);
  const [seleccionada, setSeleccionada] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroMateria, setFiltroMateria] = useState('todas');
  const [mostrarCodigo, setMostrarCodigo] = useState(false);
  const [vista, setVista] = useState('materias'); // 'materias' | 'resultados'
  const [nombreAlumno, setNombreAlumno] = useState('');
  const resultados = useTracker(() => Resultados.find({}, { sort: { fecha: -1 } }).fetch());

  // Formularios
  const [nuevaMateria, setNuevaMateria] = useState('');
  const [emojiMateria, setEmojiMateria] = useState('📚');
  const [colorMateria, setColorMateria] = useState('#7c3aed');
  const [descMateria, setDescMateria] = useState('');
  const [nuevaPregunta, setNuevaPregunta] = useState('');
  const [materiaPregunta, setMateriaPregunta] = useState('');
  const [dificultad, setDificultad] = useState('facil');
  const [ops, setOps] = useState(['','','','']);
  const [correcta, setCorrecta] = useState('');
  const [explicacion, setExplicacion] = useState('');

  const timerRef = useRef(null);

  useEffect(() => {
  Meteor.subscribe('materias');
  Meteor.subscribe('preguntas');
  Meteor.subscribe('salas');
  Meteor.subscribe('jugadores');
}, []);

  const materias = useTracker(() => Materias.find({}, { sort: { creada: -1 } }).fetch());
  const todasPreguntas = useTracker(() => Preguntas.find({}, { sort: { creada: -1 } }).fetch());
  const salas = useTracker(() => Salas.find({}, { sort: { creada: -1 } }).fetch());
  const ranking = useTracker(() => Jugadores.find({}, { sort: { puntos: -1 }, limit: 20 }).fetch());

  const preguntasJuego = useMemo(() => {
    let base = todasPreguntas;
    if (materiasSel.length > 0) base = base.filter(p => materiasSel.includes(p.materiaId));
    if (modo === 'contrarreloj') base = base.slice(0, 10);
    return mezclar ? revolver(base) : base;
 }, [materiasSel, todasPreguntas, modo, mezclar]);

  // TIMER
  useEffect(() => {
    if (pantalla !== 'juego') return;
    setTiempo(modo === 'contrarreloj' ? 10 : modo === 'supervivencia' ? 15 : 20);
    timerRef.current = setInterval(() => {
      setTiempo(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          manejarTiempoAgotado();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [pantalla, preguntaActual]);

  const manejarTiempoAgotado = () => {
    setFeedback('tiempo');
    setRacha(0);
    setTimeout(() => {
      setFeedback(null);
      if (preguntaActual + 1 < preguntasJuego.length) setPreguntaActual(preguntaActual + 1);
      else terminarJuego();
    }, 1200);
  };

  const toggleMateria = (id) => setMateriasSel(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);

  const guardarPerfil = () => {
    localStorage.setItem('eduquiz_nombre', nombre);
    localStorage.setItem('eduquiz_avatar', avatar);
    alert('Perfil guardado ✅');
  };

  const crearMateria = () => {
  if (!nuevaMateria.trim()) return alert('Escribe el nombre de la materia');
  Meteor.call('materias.crear', nuevaMateria.trim(), descMateria || '', (err, res) => {
    if (err) {
      alert('Error: ' + (err.reason || err.message));
    } else {
      alert('¡Materia creada!');
      setNuevaMateria('');
      setDescMateria('');
      setPantalla('inicio');
    }
  });
};
  

  const crearPregunta = () => {
  if (!materiaPregunta) return alert('Elige una materia');
  if (!nuevaPregunta.trim()) return alert('Escribe la pregunta');
  if (ops.some(o => !o.trim())) return alert('Llena las 4 opciones');
  if (correcta === '' || correcta === null || correcta === undefined) return alert('Marca la respuesta correcta');

  Meteor.call('preguntas.crear', materiaPregunta, nuevaPregunta.trim(), ops, ops.indexOf(correcta), (err, res) => {
    if (err) {
      alert('Error: ' + err.reason);
      return;
    }
    alert('¡Pregunta creada!');
    setNuevaPregunta('');
    setOps(['', '', '', '']);
    setCorrecta('');
    setExplicacion('');
  });
};

  const crearSala = () => {
    if (!nombre.trim()) return alert('Escribe tu nombre primero');
    if (preguntasJuego.length === 0) return alert('No hay preguntas en esas materias. Crea algunas primero.');
    const codigo = Math.random().toString(36).substring(2,6).toUpperCase();
    const id = Salas.insert({ nombre, codigo, puntos: 0, materias: materiasSel, modo, jugadores: [{ nombre, avatar }], creada: new Date() });
    setMiSala({ _id: id, codigo });
    setCodigoSala(codigo);
    setPuntos(0); setPreguntaActual(0); setRacha(0); setCorrectas(0); setMejorRacha(0);
    setPantalla('lobby');
  };

  const unirseSala = () => {
    if (!nombre.trim()) return alert('Escribe tu nombre');
    const sala = Salas.findOne({ codigo: codigoSala.toUpperCase() });
    if (!sala) return alert('Esa sala no existe ❌');
    Salas.update(sala._id, { $push: { jugadores: { nombre, avatar } } });
    setMiSala(sala);
    if (sala.materias) setMateriasSel(sala.materias);
    if (sala.modo) setModo(sala.modo);
    setPantalla('lobby');
  };

  const responder = (opcion) => {
    if (feedback) return;
    clearInterval(timerRef.current);
    const pregunta = preguntasJuego[preguntaActual];
    setSeleccionada(opcion);
    if (opcion === pregunta.opciones[pregunta.respuestaCorrecta]){
      const bonusTiempo = tiempo * 5;
      const bonusRacha = racha >= 2 ? 50 : 0;
      const ganado = 100 + bonusTiempo + bonusRacha;
      setPuntos(p => p + ganado);
      setCorrectas(c => c + 1);
      const nuevaRacha = racha + 1;
      setRacha(nuevaRacha);
      if (nuevaRacha > mejorRacha) setMejorRacha(nuevaRacha);
      setFeedback(`correcto:${ganado}`);
    } else {
      setRacha(0);
      if (modo === 'supervivencia') {
        setFeedback('perdiste');
        setTimeout(() => terminarJuego(), 1500);
        return;
      }
      setFeedback(`incorrecto:${pregunta.opciones[pregunta.respuestaCorrecta]}`);
    }
    setTimeout(() => {
      setFeedback(null); setSeleccionada(null);
      if (preguntaActual + 1 < preguntasJuego.length) setPreguntaActual(preguntaActual + 1);
      else terminarJuego();
    }, 1600);
  };

  const terminarJuego = () => {
    clearInterval(timerRef.current);
    const total = puntos;
    Jugadores.insert({ nombre, avatar, puntos: total, correctas, totalPreguntas: preguntasJuego.length, modo, materias: materiasSel, fecha: new Date() });
    if (miSala) Salas.update(miSala._id, { $set: { puntos: total } });
    Resultados.insert({
    nombreAlumno: nombre || 'Anónimo',
    materiaId: preguntasJuego[0]?.materiaId || 'general',
    materiaNombre: Materias.findOne({ _id: preguntasJuego[0]?.materiaId })?.nombre || 'General',
    aciertos: correctas,
    total: preguntasJuego.length,
    puntos: total,
    fecha: new Date(),
    });
    setPantalla('resultado');
  };

  const reiniciar = () => { setPantalla('inicio'); setPuntos(0); setPreguntaActual(0); setMiSala(null); setCodigoSala(''); setFeedback(null); };

  const preguntasFiltradas = todasPreguntas.filter(p => {
    const porMateria = filtroMateria === 'todas' || p.materiaId === filtroMateria;
    const porTexto = p.texto.toLowerCase().includes(busqueda.toLowerCase());
    return porMateria && porTexto;
  });

  // ============ PANTALLA JUEGO ============
  if (pantalla === 'juego') {
    const pregunta = preguntasJuego[preguntaActual];
    if (!pregunta) return <div style={s.fondo}><h1>No hay preguntas</h1><button style={s.btn} onClick={reiniciar}>Volver</button></div>;
    const mat = materias.find(m => m._id === pregunta.materiaId);
    const opcionesRev = mezclar ? revolver(pregunta.opciones) : pregunta.opciones;
    const porcTiempo = (tiempo / 20) * 100;
    return (
      <div style={s.fondo}>
        <div style={s.topBar}>
          <span>⭐ {puntos}</span><span>🔥 {racha} racha</span><span>❓ {preguntaActual+1}/{preguntasJuego.length}</span>
        </div>
        <div style={{...s.timerBar, background: tiempo <= 5 ? '#ef4444' : '#334155'}}>
          <div style={{...s.timerFill, width: `${porcTiempo}%`, background: tiempo <= 5 ? '#fca5a5' : '#22c55e'}} />
          <span style={s.timerText}>⏱️ {tiempo}s {modo === 'contrarreloj' && '⚡ CONTRARRELOJ'} {modo === 'supervivencia' && '💀 SUPERVIVENCIA'}</span>
        </div>
        <div style={{...s.card, ...s.anim}} key={preguntaActual}>
          <div style={{display:'flex', justifyContent:'space-between'}}>
            <span style={{...s.chip, background: mat?.color || '#7c3aed', color:'white'}}>{mat?.emoji} {mat?.nombre}</span>
            <span style={s.chip}> {pregunta.dificultad === 'facil' ? '🟢 Fácil' : pregunta.dificultad === 'media' ? '🟡 Media' : '🔴 Difícil'}</span>
          </div>
          <h2 style={{fontSize:26, lineHeight:1.3}}>{pregunta.texto}</h2>
          {feedback?.startsWith('correcto') && <div style={{...s.feedback, background:'#dcfce7'}}>✅ ¡CORRECTO! +{feedback.split(':')[1]} pts 🎉</div>}
          {feedback?.startsWith('incorrecto') && <div style={{...s.feedback, background:'#fee2e2'}}>❌ Era: {feedback.split(':')[1]} {pregunta.explicacion && <><br/><small>💡 {pregunta.explicacion}</small></>}</div>}
          {feedback === 'tiempo' && <div style={{...s.feedback, background:'#fef3c7'}}>⏰ ¡Se acabó el tiempo!</div>}
          {feedback === 'perdiste' && <div style={{...s.feedback, background:'#fee2e2'}}>💀 Perdiste en supervivencia</div>}
          {opcionesRev.map((op,i) => {
            let bg = COLORES[i];
            if (seleccionada === op && feedback?.startsWith('correcto')) bg = '#22c55e';
            if (seleccionada === op && feedback?.startsWith('incorrecto')) bg = '#ef4444';
            return <button key={i} disabled={!!feedback} style={{...s.btnOpcion, background: bg}} onClick={()=>responder(op)}>{['A','B','C','D'][i]}  •  {op}</button>;
          })}
        </div>
        <button style={{...s.btn, background:'#64748b'}} onClick={terminarJuego}>Terminar partida</button>
      </div>
    );
  }

  if (pantalla === 'lobby') {
    return (
      <div style={s.fondo}>
        <h1 className="anim-flotar" style={{fontSize:50}}>⏳ ¡Sala lista!</h1>
        <div style={s.card}>
          <p style={{textAlign:'center'}}>Comparte este código</p>
          <div onClick={()=>setMostrarCodigo(!mostrarCodigo)} style={{textAlign:'center', fontSize:44, fontWeight:800, letterSpacing:8, cursor:'pointer', color:'#7c3aed'}}>{mostrarCodigo ? codigoSala : '••••'}</div>
          <p style={{textAlign:'center', fontSize:12, color:'#64748b'}}>Toca para mostrar / ocultar</p>
          <p>👤 {avatar} {nombre} • Modo: {modo} • Materias: {materiasSel.length || 'Todas'}</p>
          <p>❓ Preguntas revueltas: {preguntasJuego.length}</p>
          <button style={{...s.btn, background:'#22c55e', fontSize:20, padding:18}} onClick={()=>setPantalla('juego')}>▶️ ¡A JUGAR!  
            <input
            style={s.input}
            placeholder="✏️ Tu nombre (para el historial)"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
           />
          </button>
          <button style={{...s.btn, background:'#64748b'}} onClick={reiniciar}>Salir</button>
        </div>
      </div>
    );
  }

  if (pantalla === 'resultado') {
    const porc = preguntasJuego.length ? Math.round((correctas / preguntasJuego.length) * 100) : 0;
    return (
      <div style={s.fondo}>
        <div style={{fontSize:80}} className="anim-flotar">{porc >= 80 ? '🏆' : porc >= 50 ? '🎉' : '💪'}</div>
        <h1>¡Fin del juego!</h1>
        <div style={s.card}>
          <h2 style={{textAlign:'center'}}>{avatar} {nombre}</h2>
          <h1 style={{textAlign:'center', fontSize:52, margin:0}}>{puntos} pts</h1>
          <div style={s.statsGrid}>
            <div style={s.stat}><b>{correctas}/{preguntasJuego.length}</b><span>Correctas</span></div>
            <div style={s.stat}><b>{porc}%</b><span>Precisión</span></div>
            <div style={s.stat}><b>🔥 {mejorRacha}</b><span>Mejor racha</span></div>
          </div>
          <div style={{height:12, background:'#e2e8f0', borderRadius:10, overflow:'hidden'}}><div style={{height:'100%', width:`${porc}%`, background: porc>=80 ? '#22c55e' : porc>=50 ? '#eab308' : '#ef4444', transition:'width 0.8s'}} /></div>
          <p style={{textAlign:'center'}}>{porc>=80 ? '🔥 ¡ERES UN CRACK!' : porc>=50 ? '👍 ¡Muy bien jugado!' : '💪 Sigue practicando, tú puedes'}</p>
          <button style={s.btn} onClick={()=>{ setPuntos(0); setPreguntaActual(0); setCorrectas(0); setRacha(0); setPantalla('juego'); }}>🔁 Jugar otra vez</button>
          <button style={{...s.btn, background:'#64748b'}} onClick={reiniciar}>🏠 Inicio</button>
        </div>
        <div style={s.card}><h3>🏆 Top 5</h3>{ranking.slice(0,5).map((r,i)=><div key={r._id} style={s.fila}><span>{i+1}. {r.avatar} {r.nombre}</span><b>{r.puntos} pts</b></div>)}</div>
      </div>
    );
  }

  {vista === 'resultados' && (
  <div>
    <h2>📊 Resultados</h2>
    <button onClick={() => Meteor.call('resultados.borrarTodos')}>Borrar todo el historial</button>
    {resultados.length === 0 ? <p>Aún no hay resultados</p> : (
      <table>
        <thead>
          <tr><th>Alumno</th><th>Materia</th><th>Calificación</th><th>Fecha</th><th></th></tr>
        </thead>
        <tbody>
          {resultados.map(r => (
            <tr key={r._id}>
              <td>{r.nombreAlumno}</td>
              <td>{r.materiaNombre}</td>
              <td>{r.aciertos} / {r.total} - {r.porcentaje}%</td>
              <td>{new Date(r.fecha).toLocaleString()}</td>
              <td><button onClick={() => Meteor.call('resultados.borrar', r._id)}>🗑️</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
)}

  // ============ INICIO ============
  return (
    <div style={s.fondo}>
      <div style={{textAlign:'center'}}>
        <h1 style={s.titulo} className="anim-flotar">🎮 EduQuiz Battle</h1>
        <p style={s.sub}>Crea tus materias • Crea tus preguntas • Reta a tus amigos</p>
        <div style={{display:'flex', gap:8, justifyContent:'center', flexWrap:'wrap'}}>
          <span style={s.pill}>📚 {materias.length} materias</span>
          <span style={s.pill}>❓ {todasPreguntas.length} preguntas</span>
          <span style={s.pill}>👥 {salas.length} salas</span>
          <span style={s.pill}>🏆 {ranking.length} jugadores</span>
        </div>
      </div>

      <div style={s.tabs}>
        {['jugar','materias','preguntas','ranking'].map(t => (
          <button key={t} onClick={()=>setTab(t)} style={{...s.tabBtn, background: tab===t ? '#7c3aed' : 'transparent', color: tab===t ? 'white' : '#cbd5e1'}}>
            {t==='jugar'?'▶️ Jugar':t==='materias'?'📚 Materias':t==='preguntas'?'❓ Preguntas':'🏆 Ranking'}
          </button>
        ))}
      </div>

      {tab === 'jugar' && (
        <>
          <div style={s.card}>
            <h2>👤 Tu perfil</h2>
            <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
              {['🦊','🐯','🦁','🐼','🦄','🤖','👽','🐲','🦸','🧑‍🎓'].map(a => (
                <button key={a} onClick={()=>setAvatar(a)} style={{...s.avatarBtn, border: avatar===a ? '3px solid #7c3aed' : '1px solid #e2e8f0', background: avatar===a ? '#ede9fe' : 'white'}}>{a}</button>
              ))}
            </div>
            <input style={s.input} placeholder="Tu nombre..." value={nombre} onChange={e=>setNombre(e.target.value)} />
            <button style={{...s.btn, background:'#0ea5e9'}} onClick={guardarPerfil}>💾 Guardar mi perfil</button>
          </div>

          <div style={s.card}>
            <h2>🎯 Elige modo de juego</h2>
            <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
              {[{id:'normal', label:'😎 Normal • 20s', desc:'Tranquilo'}, {id:'contrarreloj', label:'⚡ Contrarreloj • 10s', desc:'10 preguntas'}, {id:'supervivencia', label:'💀 Supervivencia • 15s', desc:'Si fallas, pierdes'}].map(m => (
                <button key={m.id} onClick={()=>setModo(m.id)} style={{...s.modoBtn, background: modo===m.id ? '#7c3aed' : '#f1f5f9', color: modo===m.id ? 'white' : 'black'}}>
                  <b>{m.label}</b><small>{m.desc}</small>
                </button>
              ))}
            </div>
            <h2>📚 Elige materias (puedes elegir varias o ninguna = todas)</h2>
            <div style={{display:'flex', flexWrap:'wrap', gap:8}}>
              {materias.map(m => {
                const activa = materiasSel.includes(m._id);
                const cant = todasPreguntas.filter(p=>p.materiaId===m._id).length;
                return <button key={m._id} onClick={()=>toggleMateria(m._id)} style={{...s.chipMateria, background: activa ? m.color : '#f1f5f9', color: activa ? 'white' : 'black'}}>{m.emoji} {m.nombre} ({cant}) {activa?'✓':''}</button>;
              })}
              {materias.length===0 && <p>👇 Primero crea una materia en la pestaña Materias</p>}
            </div>
            
            <p style={{fontSize:13, color:'#64748b'}}>🎲 Preguntas en esta partida: <b>{preguntasJuego.length}</b> • Se revuelven solas cada partida</p>
            <label style={{display:'flex', gap:8, alignItems:'center', fontSize:14, margin:'8px 0'}}>
  <input type="checkbox" checked={mezclar} onChange={e=>setMezclar(e.target.checked)} /> Preguntas revueltas
</label>
            <button style={{...s.btn, fontSize:18, padding:16}} onClick={crearSala}>✨ Crear Sala y Jugar</button>
            <div style={{display:'flex', gap:8}}>
              <input style={{...s.input, flex:1}} placeholder="Código de sala" value={codigoSala} onChange={e=>setCodigoSala(e.target.value.toUpperCase())} />
              <button style={{...s.btn, background:'#22c55e'}} onClick={unirseSala}>👥 Unirse</button>
            </div>
          </div>
        </>
      )}

      {tab === 'materias' && (
        <div style={s.card}>
          <h2>➕ Crear tu materia</h2>
          <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>{EMOJIS.map(e=><button key={e} onClick={()=>setEmojiMateria(e)} style={{...s.avatarBtn, border: emojiMateria===e ? '3px solid #7c3aed' : '1px solid #e2e8f0'}}>{e}</button>)}</div>
          <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>{COLORES.map(c=><button key={c} onClick={()=>setColorMateria(c)} style={{width:36, height:36, borderRadius:'50%', background:c, border: colorMateria===c ? '3px solid black' : 'none', cursor:'pointer'}} />)}</div>
          <input style={s.input} placeholder="Nombre: Ej. Historia, Matemáticas..." value={nuevaMateria} onChange={e=>setNuevaMateria(e.target.value)} />
          <input style={s.input} placeholder="Descripción (opcional): Ej. Para el examen del viernes" value={descMateria} onChange={e=>setDescMateria(e.target.value)} />
          <button style={{...s.btn, background:'#f97316'}} onClick={crearMateria}>➕ Crear Materia</button>
          <h3>Tus materias ({materias.length})</h3>
          {materias.map(m => {
            const cant = todasPreguntas.filter(p=>p.materiaId===m._id).length;
            return (
              <div key={m._id} style={{...s.fila, borderLeft:`6px solid ${m.color}`, paddingLeft:10}}>
                <span><b>{m.emoji} {m.nombre}</b> <br/><small>{m.descripcion || ''} • {cant} preguntas • por {m.creador}</small></span>
                <button style={s.btnChico} onClick={()=>{ if(confirm(`Borrar ${m.nombre}?`)){ Meteor.call('materias.borrar', m._id, (err, res)=>{ console.log('RESULTADO BORRAR', err, res); }); } }}>🗑️</button>
              </div>
            );
          })}
          {materias.length===0 && <p style={{textAlign:'center', color:'#64748b'}}>Aún no tienes materias. ¡Crea la primera arriba! 👆</p>}
        </div>
      )}

      {tab === 'preguntas' && (
        <div style={s.card}>
          <h2>❓ Crear tu pregunta</h2>
          <select style={s.input} value={materiaPregunta} onChange={e=>setMateriaPregunta(e.target.value)}>
            <option value="">-- Elige la materia --</option>
            {materias.map(m=><option key={m._id} value={m._id}>{m.emoji} {m.nombre}</option>)}
          </select>
          <input style={s.input} placeholder="Escribe tu pregunta..." value={nuevaPregunta} onChange={e=>setNuevaPregunta(e.target.value)} />
          {ops.map((op,i)=>(
            <div key={i} style={{display:'flex', gap:8}}>
              <input style={{...s.input, flex:1}} placeholder={`Opción ${['A','B','C','D'][i]}`} value={op} onChange={e=>{ const n=[...ops]; n[i]=e.target.value; setOps(n); }} />
              <button onClick={()=>setCorrecta(op)} disabled={!op} style={{...s.btn, width:'auto', whiteSpace:'nowrap', flexShrink: 0, background: correcta===op && op ? '#22c55e' : '#e2e8f0', color: correcta===op && op ? 'white' : 'black', padding:'10px 14px'}}>{correcta===op && op ? '✅ Correcta' : 'Marcar'}</button>
            </div>
          ))}
          <select style={s.input} value={dificultad} onChange={e=>setDificultad(e.target.value)}>
            <option value="facil">🟢 Fácil</option><option value="media">🟡 Media</option><option value="dificil">🔴 Difícil</option>
          </select>
          <input style={s.input} placeholder="Explicación (opcional): ¿Por qué es correcta?" value={explicacion} onChange={e=>setExplicacion(e.target.value)} />
          <button style={{...s.btn, background:'#ec4899'}} onClick={crearPregunta}>💾 Guardar Pregunta</button>

          <h3>Buscar y filtrar</h3>
          <input style={s.input} placeholder="🔍 Buscar pregunta..." value={busqueda} onChange={e=>setBusqueda(e.target.value)} />
          <select style={s.input} value={filtroMateria} onChange={e=>setFiltroMateria(e.target.value)}>
            <option value="todas">Todas las materias</option>
            {materias.map(m=><option key={m._id} value={m._id}>{m.emoji} {m.nombre}</option>)}
          </select>
          <p>Mostrando {preguntasFiltradas.length} preguntas</p>
          {preguntasFiltradas.map(p=>{
            const m = materias.find(x=>x._id===p.materiaId);
            return (
              <div key={p._id} style={s.preguntaCard}>
                <div style={{display:'flex', justifyContent:'space-between'}}><span style={{...s.chip, background:m?.color||'#7c3aed', color:'white'}}>{m?.emoji} {m?.nombre}</span><span>{p.dificultad==='facil'?'🟢':p.dificultad==='media'?'🟡':'🔴'}</span></div>
                <b>{p.texto}</b>
                <div style={{display:'flex', flexWrap:'wrap', gap:6}}>{p.opciones.map((o,i)=><span key={i} style={{...s.chip, background: i===p.respuestaCorrecta ? '#dcfce7' : '#f1f5f9'}}>{i===p.respuestaCorrecta? '✅':''}{o}</span>)}</div>
                {p.explicacion && <small>💡 {p.explicacion}</small>}
                <div style={{display:'flex', justifyContent:'space-between'}}><small>Por {p.creador}</small><button style={s.btnChico} onClick={()=>Preguntas.remove(p._id)}>🗑️ Borrar</button></div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'ranking' && (
        <div style={s.card}>
          <h2>🏆 Ranking Global</h2>
          {ranking.map((r,i)=>(
            <div key={r._id} style={{...s.fila, background: i===0 ? '#fef3c7' : 'white', borderRadius:10, padding:10}}>
              <span>{i===0?'🥇':i===1?'🥈':i===2?'🥉':`${i+1}.`} {r.avatar} <b>{r.nombre}</b> <small>• {r.modo} • {r.correctas}/{r.totalPreguntas} correctas</small></span>
              <b>{r.puntos} pts</b>
            </div>
          ))}
          {ranking.length===0 && <p style={{textAlign:'center'}}>Aún nadie ha jugado. ¡Sé el primero! 🏆</p>}
          <button style={{...s.btn, background:'#ef4444'}} onClick={()=>{ if(confirm('¿Borrar todo el ranking?')) ranking.forEach(r=>Jugadores.remove(r._id)); }}>🗑️ Limpiar ranking</button>
          <h3>📚 Salas recientes</h3>
          {salas.slice(0,5).map(sala=>(
            <div key={sala._id} style={s.fila}><span> Sala {sala.codigo} • {sala.nombre} • {sala.modo}</span><b>{sala.puntos} pts</b></div>
          ))}
        </div>
      )}

      <p style={{color:'#64748b', fontSize:12, textAlign:'center'}}>Hecho con ❤️ para aprender jugando • EduQuiz Battle</p>
    </div>
  );
}

const s = {
  fondo: { minHeight:'100vh', background:'linear-gradient(180deg,#0f172a,#1e1b4b,#312e81)', color:'white', display:'flex', flexDirection:'column', alignItems:'center', padding:16, gap:14, fontFamily:"'Fredoka', Arial" },
  titulo: { fontSize:44, margin:8, textAlign:'center' },
  sub: { color:'#cbd5e1', marginTop:-6, textAlign:'center' },
  pill: { background:'rgba(255,255,255,0.15)', padding:'6px 12px', borderRadius:20, fontSize:13 },
  tabs: { display:'flex', gap:6, background:'rgba(255,255,255,0.1)', padding:6, borderRadius:16, flexWrap:'wrap', justifyContent:'center' },
  tabBtn: { padding:'10px 16px', borderRadius:12, border:'none', fontWeight:'bold', cursor:'pointer', fontSize:14 },
  card: { background:'white', color:'black', padding:20, borderRadius:20, width:'100%', maxWidth:600, display:'flex', flexDirection:'column', gap:12, boxShadow:'0 15px 35px rgba(0,0,0,0.35)', animation:'entrar 0.35s ease' },
  anim: { animation:'entrar 0.35s ease' },
  input: { padding:13, borderRadius:12, border:'1.5px solid #cbd5e1', fontSize:15, width:'100%' },
  btn: { padding:14, borderRadius:13, border:'none', background:'#7c3aed', color:'white', fontSize:15, fontWeight:'bold', cursor:'pointer', width:'100%' },
  btnOpcion: { padding:16, borderRadius:14, border:'none', color:'white', fontSize:16, fontWeight:'bold', cursor:'pointer', width:'100%', textAlign:'left' },
  btnChico: { padding:'7px 10px', borderRadius:9, border:'none', background:'#fee2e2', cursor:'pointer' },
  chip: { padding:'6px 10px', borderRadius:20, fontSize:12, fontWeight:'bold' },
  chipMateria: { padding:'10px 14px', borderRadius:20, border:'none', fontWeight:'bold', cursor:'pointer', fontSize:14 },
  fila: { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:'1px solid #eee', gap:10 },
  avatarBtn: { width:46, height:46, borderRadius:12, fontSize:22, cursor:'pointer', background:'white' },
  modoBtn: { flex:1, minWidth:120, padding:12, borderRadius:14, border:'none', cursor:'pointer', display:'flex', flexDirection:'column', gap:4, alignItems:'center' },
  topBar: { display:'flex', justifyContent:'space-between', width:'100%', maxWidth:600, fontWeight:'bold', fontSize:16 },
  timerBar: { width:'100%', maxWidth:600, height:28, borderRadius:14, overflow:'hidden', position:'relative', display:'flex', alignItems:'center', justifyContent:'center' },
  timerFill: { position:'absolute', left:0, top:0, height:'100%', transition:'width 1s linear' },
  timerText: { position:'relative', fontWeight:'bold', color:'white', fontSize:13 },
  feedback: { padding:13, borderRadius:12, fontWeight:'bold', textAlign:'center' },
  statsGrid: { display:'flex', gap:10 },
  stat: { flex:1, background:'#f8fafc', borderRadius:14, padding:12, display:'flex', flexDirection:'column', alignItems:'center', gap:4 },
  preguntaCard: { border:'1px solid #e2e8f0', borderRadius:14, padding:12, display:'flex', flexDirection:'column', gap:8, background:'#f8fafc' },
};

export default App;