import { useEffect, useState } from 'react'

export const perfis = { SECRETARIA: 'Secretaria', ALUNO: 'Aluno', PROFESSOR: 'Professor' }
export const situacoes = {
  PROGRAMADO: 'Programado', ABERTO: 'Matrículas abertas', AGUARDANDO_FECHAMENTO: 'Aguardando fechamento',
  FECHADO: 'Fechado', PREVISTA: 'Prevista', ATIVA: 'Ativa', CANCELADA: 'Cancelada',
}
export const motivos = {
  INSCRICAO: 'Inscrição', AJUSTE: 'Ajuste de escolhas', CANCELAMENTO: 'Cancelamento', FECHAMENTO: 'Fechamento',
}

export function data(iso) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export function useTarefa() {
  const [andamento, setAndamento] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  async function executar(tarefa, mensagem = '') {
    setAndamento(true)
    setErro('')
    setSucesso('')
    try {
      await tarefa()
      setSucesso(mensagem)
      return true
    } catch (falha) {
      setErro(falha.message)
      return false
    } finally {
      setAndamento(false)
    }
  }
  return { andamento, erro, sucesso, executar }
}

export function useDados(carregar, dependencia) {
  const [resultado, setResultado] = useState({ dados: null, erro: '' })
  useEffect(() => {
    let atual = true
    carregar().then(
      dados => { if (atual) setResultado({ dados, erro: '' }) },
      erro => { if (atual) setResultado({ dados: null, erro: erro.message }) },
    )
    return () => { atual = false }
  }, [dependencia])
  return resultado
}

export function Marca() {
  return <span className="marca"><span className="emblema" aria-hidden="true">M</span>Sistema de Matrículas</span>
}

export function Avisos({ erro, sucesso }) {
  return <>
    {erro && <p className="aviso erro" role="alert">{erro}</p>}
    {sucesso && <p className="aviso sucesso" role="status">{sucesso}</p>}
  </>
}

export function Estado({ valor }) {
  const tom = ['ABERTO', 'ATIVA'].includes(valor) ? 'positivo' : valor === 'CANCELADA' ? 'negativo' : ''
  return <span className={'estado ' + tom}>{situacoes[valor] || valor}</span>
}

export function SeletorSemestre({ semestres, selecionado, onChange, onAtualizar, periodo = 'Matrículas' }) {
  if (!semestres.length) return <p className="painel vazio">Nenhum semestre disponível para este perfil.</p>
  if (!selecionado) return null
  return <section className="painel semestre">
    <label>Semestre
      <select value={selecionado.id} onChange={evento => onChange(evento.target.value)}>
        {semestres.map(item => <option key={item.id}>{item.id}</option>)}
      </select>
    </label>
    <div><span className="rotulo">{periodo}</span><p>{data(selecionado.inicio)} até {data(selecionado.fim)}</p></div>
    <Estado valor={selecionado.estado} />
    <button className="secundario" onClick={onAtualizar}>Atualizar</button>
  </section>
}

export function OfertaTabela({ ofertas, renderAcao }) {
  if (!ofertas.length) return <p>Sem ofertas neste semestre.</p>
  return <div className="rolagem"><table>
    <thead><tr><th scope="col">Disciplina</th><th scope="col">Professor</th><th scope="col">Matriculados</th>
      <th scope="col">Situação</th>{renderAcao && <th scope="col">Lista</th>}</tr></thead>
    <tbody>{ofertas.map(oferta => <tr key={oferta.id}>
      <th scope="row">{oferta.nome}<small>{oferta.id} · {oferta.creditos} créditos</small></th>
      <td>{oferta.professor}</td><td>{oferta.matriculados} / 60</td>
      <td><Estado valor={oferta.estado === 'PREVISTA' && oferta.vagas === 0 ? 'Lotada' : oferta.estado} /></td>
      {renderAcao && <td>{renderAcao(oferta)}</td>}
    </tr>)}</tbody>
  </table></div>
}

export function Recibo({ recibo, ofertas }) {
  if (!recibo) return null
  const nomes = recibo.ofertaIds.map(id => ofertas.find(oferta => oferta.id === id)?.nome || id)
  return <dl className="recibo">
    <div><dt>Protocolo</dt><dd>{recibo.protocolo}</dd></div>
    <div><dt>Motivo</dt><dd>{motivos[recibo.motivo]}</dd></div>
    <div><dt>Disciplinas</dt><dd>{nomes.join(', ') || 'Nenhuma disciplina a cobrar'}</dd></div>
    <div><dt>Emissão</dt><dd>{data(recibo.emitidoEm)}</dd></div>
  </dl>
}
