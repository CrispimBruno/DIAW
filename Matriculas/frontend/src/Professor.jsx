import { useState } from 'react'
import { api } from './api'
import { Avisos, OfertaTabela, SeletorSemestre, useDados } from './comum'

const base = '/professor/semestres'

export default function Professor() {
  const [id, setId] = useState('')
  const [idOferta, setIdOferta] = useState('')
  const [revisao, setRevisao] = useState(0)
  const { dados: semestres, erro } = useDados(() => api(base), revisao)
  const semestre = semestres?.find(item => item.id === id) || semestres?.[0]
  const oferta = semestre?.ofertas.find(item => item.id === idOferta)
  return <>
    <div className="titulo"><h1>Minhas turmas</h1></div>
    <Avisos erro={erro} />
    {!semestres && !erro && <p role="status">Carregando semestres…</p>}
    {semestres && <SeletorSemestre semestres={semestres} selecionado={semestre}
      onChange={novo => { setId(novo); setIdOferta('') }}
      onAtualizar={() => setRevisao(atual => atual + 1)} />}
    {semestre && <section className="painel bloco"><h2>Ofertas sob minha responsabilidade</h2>
      <OfertaTabela ofertas={semestre.ofertas} renderAcao={item =>
        <button className="secundario pequeno" aria-pressed={item.id === idOferta}
          aria-label={'Ver alunos de ' + item.nome} onClick={() => setIdOferta(item.id)}>Ver alunos</button>} />
    </section>}
    {oferta && <Turma key={semestre.id + '/' + oferta.id + ':' + revisao} semestreId={semestre.id} oferta={oferta} />}
  </>
}

function Turma({ semestreId, oferta }) {
  const caminho = base + '/' + semestreId + '/ofertas/' + oferta.id + '/alunos'
  const { dados: alunos, erro } = useDados(() => api(caminho), caminho)
  return <section className="painel bloco" aria-live="polite">
    <h2>Alunos de {oferta.nome}</h2><Avisos erro={erro} />
    {!alunos && !erro && <p>Carregando alunos…</p>}
    {alunos?.length === 0 && <p>Nenhum aluno matriculado nesta oferta.</p>}
    {!!alunos?.length && <div className="rolagem"><table>
      <thead><tr><th scope="col">Nome</th><th scope="col">Usuário</th><th scope="col">Curso</th></tr></thead>
      <tbody>{alunos.map(aluno => <tr key={aluno.login}>
        <th scope="row">{aluno.nome}</th><td>{aluno.login}</td><td>{aluno.cursoId}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>
}
