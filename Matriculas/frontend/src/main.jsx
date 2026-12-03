import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from './api'
import { Avisos, Marca, perfis, useTarefa } from './comum'
import Aluno from './Aluno'
import Professor from './Professor'
import Secretaria from './Secretaria'
import './estilo.css'

const paineis = { SECRETARIA: Secretaria, ALUNO: Aluno, PROFESSOR: Professor }

function Login({ onLogin, erroInicial }) {
  const tarefa = useTarefa()
  function entrar(evento) {
    evento.preventDefault()
    const dados = new URLSearchParams(new FormData(evento.currentTarget))
    dados.set('username', dados.get('username').trim().toLowerCase())
    tarefa.executar(async () => {
      await api('/auth/entrar', { method: 'POST', dados })
      onLogin(await api('/auth/eu'))
    })
  }
  return <div className="acesso">
    <aside className="capa">
      <Marca />
      <div className="capa-texto"><p className="rotulo">Portal acadêmico</p><h1>Matrículas<br /> e turmas</h1></div>
      <div className="orbita orbita-externa" aria-hidden="true" /><div className="orbita orbita-interna" aria-hidden="true" />
    </aside>
    <main className="entrada">
      <form onSubmit={entrar}>
        <h2>Entrar no portal</h2>
        <p>Use sua conta acadêmica para acessar o sistema.</p>
        <Avisos erro={tarefa.erro || erroInicial} />
        <label>Usuário<input name="username" autoComplete="username" required maxLength={32} /></label>
        <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
        <button disabled={tarefa.andamento}>{tarefa.andamento ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  </div>
}

function App() {
  const [usuario, setUsuario] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erroInicial, setErroInicial] = useState('')
  const tarefa = useTarefa()
  useEffect(() => {
    api('/auth/eu').then(setUsuario).catch(erro => {
      if (erro.status !== 401) setErroInicial(erro.message)
    }).finally(() => setCarregando(false))
  }, [])

  if (carregando) return <main className="carregando" role="status">Carregando portal…</main>
  if (!usuario) return <Login erroInicial={erroInicial} onLogin={novo => { setUsuario(novo); setErroInicial('') }} />
  const Painel = paineis[usuario.perfil]
  return <>
    <header className="topo"><div className="largura topo-interno">
      <Marca />
      <div className="conta"><div><strong>{usuario.nome}</strong><small>{perfis[usuario.perfil]}</small></div>
        <button className="secundario" disabled={tarefa.andamento} onClick={() => tarefa.executar(async () => {
          await api('/auth/sair', { method: 'POST' })
          setUsuario(null)
        })}>Sair</button>
      </div>
    </div></header>
    <main className="largura conteudo"><Avisos erro={tarefa.erro} /><Painel /></main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
