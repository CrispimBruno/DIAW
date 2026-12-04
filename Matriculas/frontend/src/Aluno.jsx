import { useEffect, useState } from 'react'
import { api } from './api'
import { Avisos, Estado, Recibo, SeletorSemestre, useDados, useTarefa } from './comum'

const base = '/aluno/semestres'
const destinoAposMatricula = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ&start_radio=1'
const segundosAteRedirecionar = 4

export default function Aluno() {
  const [id, setId] = useState('')
  const [revisao, setRevisao] = useState(0)
  const [redirecionando, setRedirecionando] = useState(false)
  const tarefa = useTarefa()
  const { dados: semestres, erro } = useDados(() => api(base), revisao)
  const semestre = semestres?.find(item => item.id === id) || semestres?.[0]
  const atualizar = () => setRevisao(atual => atual + 1)

  useEffect(() => {
    if (!redirecionando) return
    const temporizador = window.setTimeout(
      () => window.location.assign(destinoAposMatricula), segundosAteRedirecionar * 1000,
    )
    function aoVoltar(evento) {
      if (evento.persisted) {
        window.clearTimeout(temporizador)
        setRedirecionando(false)
      }
    }
    window.addEventListener('pageshow', aoVoltar)
    return () => {
      window.clearTimeout(temporizador)
      window.removeEventListener('pageshow', aoVoltar)
    }
  }, [redirecionando])

  return <>
    <div className="titulo"><h1>Minhas matrículas</h1></div>
    <Avisos erro={erro || tarefa.erro} sucesso={tarefa.sucesso} />
    {redirecionando && <p className="aviso sucesso" role="status">
      Inscrição salva com sucesso. Você será redirecionado para o YouTube em {segundosAteRedirecionar} segundos.{' '}
      <a href={destinoAposMatricula}>Abrir o vídeo agora</a>
    </p>}
    {!semestres && !erro && <p role="status">Carregando semestres…</p>}
    {semestres && <SeletorSemestre semestres={semestres} selecionado={semestre}
      onChange={setId} onAtualizar={atualizar} />}
    {semestre && <Inscricao key={semestre.id + ':' + revisao}
      semestre={semestre} tarefa={tarefa} atualizar={atualizar} redirecionando={redirecionando}
      aposSalvar={() => {
        atualizar()
        setRedirecionando(true)
      }} />}
  </>
}

function Inscricao({ semestre, tarefa, atualizar, redirecionando, aposSalvar }) {
  const caminho = base + '/' + semestre.id + '/inscricao'
  const { dados, erro } = useDados(() => api(caminho), caminho)
  if (erro) return <Avisos erro={erro} />
  if (!dados) return <p role="status">Carregando inscrição…</p>
  return <Escolhas inscricao={dados.inscricao} semestre={semestre} ocupado={tarefa.andamento || redirecionando}
    onSalvar={dados => tarefa.executar(async () => {
      await api(caminho, { method: 'PUT', dados })
      aposSalvar()
    })}
    onCancelar={() => {
      if (window.confirm('Cancelar toda a sua inscrição neste semestre?')) {
        tarefa.executar(async () => {
          await api(caminho, { method: 'DELETE' })
          atualizar()
        }, 'Inscrição cancelada.')
      }
    }} />
}

function Escolhas({ inscricao, semestre, ocupado, onSalvar, onCancelar }) {
  const [primeiras, setPrimeiras] = useState(inscricao?.primeiras || [])
  const [alternativas, setAlternativas] = useState(inscricao?.alternativas || [])
  const [erroEscolha, setErroEscolha] = useState('')
  const aberto = semestre.estado === 'ABERTO'
  const nomes = new Map(semestre.ofertas.map(item => [item.id, item.nome]))
  function alterar(ofertaId, valor) {
    const novasPrimeiras = primeiras.filter(id => id !== ofertaId)
    const novasAlternativas = alternativas.filter(id => id !== ofertaId)
    if (valor === 'primeiras') novasPrimeiras.push(ofertaId)
    if (valor === 'alternativas') novasAlternativas.push(ofertaId)
    if (novasPrimeiras.length > 4 || novasAlternativas.length > 2) {
      setErroEscolha('O limite é de 4 primeiras opções e 2 alternativas.')
      return
    }
    setErroEscolha('')
    setPrimeiras(novasPrimeiras)
    setAlternativas(novasAlternativas)
  }
  function moverAlternativa(indice, direcao) {
    const ordem = [...alternativas]
    const [escolha] = ordem.splice(indice, 1)
    ordem.splice(indice + direcao, 0, escolha)
    setAlternativas(ordem)
  }

  return <>
    <form className="painel bloco" onSubmit={evento => { evento.preventDefault(); onSalvar({ primeiras, alternativas }) }}>
      <div className="cabecalho-bloco"><h2>Ofertas do semestre</h2>
        <div className="contadores"><span>Primeiras opções <b>{primeiras.length} / 4</b></span>
          <span>Alternativas <b>{alternativas.length} / 2</b></span></div></div>
      {aberto && <p className="descricao">Primeiras opções reservam vagas. As alternativas são analisadas na ordem indicada, no fechamento.</p>}
      <Avisos erro={erroEscolha} />
      <div className="ofertas">{semestre.ofertas.map(oferta => {
        const escolha = primeiras.includes(oferta.id) ? 'primeiras' : alternativas.includes(oferta.id) ? 'alternativas' : ''
        const lotada = oferta.vagas === 0
        const confirmada = inscricao?.confirmadas.includes(oferta.id)
        return <div className="oferta" key={oferta.id}>
          <div><strong>{oferta.nome}</strong><small>{oferta.id} · {oferta.creditos} créditos · {oferta.professor}</small></div>
          <div><Estado valor={oferta.estado === 'PREVISTA' && lotada ? 'Lotada' : oferta.estado} />
            {semestre.estado !== 'FECHADO' && <small>{oferta.vagas} vagas disponíveis</small>}</div>
          {aberto ? <select aria-label={'Escolha para ' + oferta.nome} value={escolha}
            onChange={evento => alterar(oferta.id, evento.target.value)} disabled={ocupado}>
            <option value="">Sem escolha</option>
            <option value="primeiras" disabled={lotada && !confirmada}>1ª opção</option>
            <option value="alternativas">Alternativa</option>
          </select> : <span>{confirmada ? 'Matriculada' : escolha === 'alternativas' ? 'Alternativa indicada'
            : escolha === 'primeiras' ? '1ª opção indicada' : 'Sem escolha'}</span>}
        </div>
      })}</div>
      {!!alternativas.length && <section className="ordem">
        <h3>Ordem das alternativas</h3>
        <ol>{alternativas.map((id, indice) => <li key={id}>
          <span>{nomes.get(id)}</span>
          {aberto && <span className="acoes">
            <button type="button" className="secundario pequeno" disabled={ocupado || indice === 0}
              aria-label={'Subir ' + nomes.get(id)} onClick={() => moverAlternativa(indice, -1)}>Subir</button>
            <button type="button" className="secundario pequeno" disabled={ocupado || indice === alternativas.length - 1}
              aria-label={'Descer ' + nomes.get(id)} onClick={() => moverAlternativa(indice, 1)}>Descer</button>
          </span>}
        </li>)}</ol>
      </section>}
      {aberto && <div className="acoes rodape-bloco">
        <button disabled={ocupado || (!primeiras.length && !alternativas.length)}>Salvar inscrição</button>
        {inscricao && !inscricao.cancelada && <button type="button" className="perigo"
          disabled={ocupado} onClick={onCancelar}>Cancelar inscrição</button>}
      </div>}
    </form>
    {inscricao?.recibo && <section className="painel bloco"><h2>Cobrança simulada</h2>
      <Recibo recibo={inscricao.recibo} ofertas={semestre.ofertas} /></section>}
  </>
}
