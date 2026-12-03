import { useState } from 'react'
import { api } from './api'
import { Avisos, OfertaTabela, Recibo, SeletorSemestre, perfis, useDados, useTarefa } from './comum'

const base = '/secretaria'
const secoes = {
  semestres: 'Currículos', gerar: 'Gerar currículo', disciplinas: 'Disciplinas',
  cursos: 'Cursos', pessoas: 'Alunos e professores',
}

export default function Secretaria() {
  const [secao, setSecao] = useState('semestres')
  const [revisao, setRevisao] = useState(0)
  const [semestreGerado, setSemestreGerado] = useState('')
  const { dados: catalogo, erro } = useDados(() => api(base + '/catalogo'), revisao)
  return <>
    <div className="titulo"><h1>Painel da secretaria</h1></div>
    <nav className="abas" aria-label="Opções da secretaria">
      {Object.entries(secoes).map(([id, nome]) =>
        <button key={id} aria-current={secao === id ? 'page' : undefined} onClick={() => {
          setSemestreGerado('')
          setSecao(id)
        }}>{nome}</button>)}
    </nav>
    <Avisos erro={erro} />
    {secao === 'semestres' && <Semestres semestreGerado={semestreGerado} />}
    {!catalogo && !erro && secao !== 'semestres' && <p role="status">Carregando catálogo…</p>}
    {catalogo && secao === 'gerar' && <Gerar catalogo={catalogo} onSucesso={id => {
      setSemestreGerado(id)
      setSecao('semestres')
    }} />}
    {catalogo && ['disciplinas', 'cursos', 'pessoas'].includes(secao) &&
      <Catalogo key={secao} tipo={secao} catalogo={catalogo} atualizar={() => setRevisao(atual => atual + 1)} />}
  </>
}

function Semestres({ semestreGerado }) {
  const [id, setId] = useState(semestreGerado)
  const [revisao, setRevisao] = useState(0)
  const [verCobrancas, setVerCobrancas] = useState(false)
  const tarefa = useTarefa()
  const { dados: semestres, erro } = useDados(() => api(base + '/semestres'), revisao)
  const semestre = semestres?.find(item => item.id === id) || semestres?.[0]
  const atualizar = () => setRevisao(atual => atual + 1)
  return <>
    <Avisos erro={erro || tarefa.erro}
      sucesso={tarefa.sucesso || (semestreGerado && 'Currículo ' + semestreGerado + ' gerado.')} />
    {semestres ? <SeletorSemestre semestres={semestres} selecionado={semestre} onChange={setId} onAtualizar={atualizar} />
      : !erro && <p role="status">Carregando semestres…</p>}
    {semestre && <section className="painel bloco">
      <div className="cabecalho-bloco"><h2>Ofertas do semestre</h2>
        <div className="acoes">
          {semestre.estado === 'AGUARDANDO_FECHAMENTO' && <button disabled={tarefa.andamento}
            onClick={() => tarefa.executar(async () => {
              await api(base + '/semestres/' + semestre.id + '/fechamento', { method: 'POST' })
              atualizar()
            }, 'Semestre fechado.')}>Fechar matrículas</button>}
          <button className="secundario" aria-expanded={verCobrancas}
            onClick={() => setVerCobrancas(atual => !atual)}>{verCobrancas ? 'Ocultar' : 'Ver'} cobranças simuladas</button>
        </div>
      </div>
      <OfertaTabela ofertas={semestre.ofertas} />
    </section>}
    {semestre && verCobrancas && <Cobrancas key={semestre.id + ':' + revisao} semestre={semestre} />}
  </>
}

function Cobrancas({ semestre }) {
  const caminho = base + '/semestres/' + semestre.id + '/cobrancas'
  const { dados, erro } = useDados(() => api(caminho), caminho)
  return <section className="painel bloco"><h2>Últimos recibos por aluno</h2><Avisos erro={erro} />
    {!dados && !erro && <p role="status">Carregando recibos…</p>}
    {dados?.length === 0 && <p>Nenhum recibo emitido para este semestre.</p>}
    {dados?.map(item => <article key={item.alunoId} className="registro-recibo">
      <h3>{item.alunoId}</h3><Recibo recibo={item.recibo} ofertas={semestre.ofertas} />
    </article>)}
  </section>
}

function Gerar({ catalogo, onSucesso }) {
  const [ofertas, setOfertas] = useState([])
  const [disciplinaId, setDisciplina] = useState('')
  const [professorId, setProfessor] = useState('')
  const tarefa = useTarefa()
  const professores = catalogo.pessoas.filter(pessoa => pessoa.perfil === 'PROFESSOR')
  const disciplinas = catalogo.disciplinas.filter(item =>
    catalogo.cursos.some(curso => curso.disciplinaIds.includes(item.id)))
  const nomes = new Map(disciplinas.map(item => [item.id, item.nome]))
  function salvar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    tarefa.executar(async () => {
      const criado = await api(base + '/semestres', { method: 'POST', dados: {
        id: form.get('id').trim(), inicio: new Date(form.get('inicio')).toISOString(),
        fim: new Date(form.get('fim')).toISOString(), ofertas,
      } })
      onSucesso(criado.id)
    })
  }
  return <form className="painel bloco" onSubmit={salvar}>
    <h2>Gerar currículo semestral</h2>
    <p className="descricao">Inclua as disciplinas do catálogo vinculadas a cursos e indique quem vai lecioná-las.</p>
    <Avisos erro={tarefa.erro} />
    <div className="grade tres">
      <label>Código do semestre<input name="id" placeholder="2026-2" pattern="[a-z0-9][a-z0-9._\-]{1,31}" required /></label>
      <label>Início das matrículas<input name="inicio" type="datetime-local" required /></label>
      <label>Fim das matrículas<input name="fim" type="datetime-local" required /></label>
    </div>
    <fieldset><legend>Ofertas</legend>
      {!disciplinas.length || !professores.length ? <p>Cadastre disciplinas, um curso e um professor antes de gerar o currículo.</p>
        : <div className="grade ofertas-form">
          <label>Disciplina<select value={disciplinaId} onChange={evento => setDisciplina(evento.target.value)}>
            <option value="">Selecione</option>{disciplinas.filter(item => !ofertas.some(oferta => oferta.disciplinaId === item.id))
              .map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select></label>
          <label>Professor<select value={professorId} onChange={evento => setProfessor(evento.target.value)}>
            <option value="">Selecione</option>{professores.map(item => <option key={item.login} value={item.login}>{item.nome}</option>)}
          </select></label>
          <button type="button" className="secundario" disabled={!disciplinaId || !professorId} onClick={() => {
            setOfertas(atual => [...atual, { disciplinaId, professorId }]); setDisciplina('')
          }}>Adicionar oferta</button>
        </div>}
      {!!ofertas.length && <ul className="lista-edicao">{ofertas.map(oferta => <li key={oferta.disciplinaId}>
        <span><strong>{nomes.get(oferta.disciplinaId)}</strong><small>{professores.find(item => item.login === oferta.professorId)?.nome}</small></span>
        <button type="button" className="secundario pequeno" aria-label={'Remover ' + nomes.get(oferta.disciplinaId)}
          onClick={() => setOfertas(atual => atual.filter(item => item.disciplinaId !== oferta.disciplinaId))}>Remover</button>
      </li>)}</ul>}
    </fieldset>
    <button className="rodape-bloco" disabled={!ofertas.length || tarefa.andamento}>Gerar currículo</button>
  </form>
}

function Catalogo({ tipo, catalogo, atualizar }) {
  const [editando, setEditando] = useState(null)
  const tarefa = useTarefa()
  const lista = catalogo[tipo]
  const nome = { disciplinas: 'disciplina', cursos: 'curso', pessoas: 'pessoa' }[tipo]
  return <div className="catalogo">
    <section className="painel bloco">
      <h2>{secoes[tipo]}</h2>
      {!lista.length && <p>Nenhum cadastro.</p>}
      <ul className="lista-edicao">{lista.map(item => <li key={item.id || item.login}>
        <span><strong>{item.nome}</strong><small>{item.id || item.login}
          {item.perfil ? ' · ' + perfis[item.perfil] : ' · ' + item.creditos + ' créditos'}</small></span>
        <button type="button" className="secundario pequeno" onClick={() => setEditando(item)}
          aria-label={'Editar ' + item.nome}>Editar</button>
      </li>)}</ul>
    </section>
    <section className="painel bloco">
      <h2>{editando ? 'Editar ' : 'Cadastrar '}{nome}</h2>
      <Avisos erro={tarefa.erro} sucesso={tarefa.sucesso} />
      <CadastroForm key={editando?.id || editando?.login || 'novo'} tipo={tipo} catalogo={catalogo} item={editando}
        andamento={tarefa.andamento} onCancelar={() => setEditando(null)} onSalvar={async dados => {
          const id = editando?.id || editando?.login
          return tarefa.executar(async () => {
            await api(base + '/' + tipo + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', dados })
            setEditando(null)
            atualizar()
          }, 'Cadastro salvo.')
        }} />
    </section>
  </div>
}

function CadastroForm({ tipo, catalogo, item, andamento, onCancelar, onSalvar }) {
  const pessoa = tipo === 'pessoas'
  const [perfil, setPerfil] = useState(item?.perfil || 'ALUNO')
  const [chave, setChave] = useState(0)
  function salvar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    const id = (item?.id || item?.login || form.get('id')).trim()
    const nome = form.get('nome').trim()
    let dados
    if (pessoa) {
      dados = { login: id, nome, perfil, senha: form.get('senha') || null,
        cursoId: perfil === 'ALUNO' ? item?.cursoId || form.get('cursoId') : null }
    } else {
      dados = { id, nome, creditos: Number(form.get('creditos')) }
      if (tipo === 'cursos') dados.disciplinaIds = form.getAll('disciplinaIds')
    }
    onSalvar(dados).then(resultado => {
      if (!item && resultado) setChave(atual => atual + 1)
    })
  }
  return <form key={chave} onSubmit={salvar} className="form-cadastro">
    <label>{pessoa ? 'Usuário' : 'Código'}<input name="id" defaultValue={item?.id || item?.login}
      pattern="[a-z0-9][a-z0-9._\-]{1,31}" readOnly={!!item} required /></label>
    <label>Nome<input name="nome" defaultValue={item?.nome} maxLength={100} required /></label>
    {pessoa ? <>
      <label>Perfil<select value={perfil} onChange={evento => setPerfil(evento.target.value)} disabled={!!item}>
        <option value="ALUNO">Aluno</option><option value="PROFESSOR">Professor</option></select></label>
      {perfil === 'ALUNO' && <label>Curso<select name="cursoId" defaultValue={item?.cursoId || ''} disabled={!!item} required>
        <option value="">Selecione</option>
        {catalogo.cursos.map(curso => <option key={curso.id} value={curso.id}>{curso.nome}</option>)}
      </select></label>}
      <label>{item ? 'Nova senha (opcional)' : 'Senha inicial'}
        <input name="senha" type="password" autoComplete="new-password" minLength={8} maxLength={72} required={!item} /></label>
    </> : <label>Créditos<input name="creditos" type="number" min="1" defaultValue={item?.creditos} required /></label>}
    {tipo === 'cursos' && <fieldset><legend>Disciplinas do curso</legend>
      {catalogo.disciplinas.length === 0 && <p>Cadastre as disciplinas primeiro.</p>}
      {catalogo.disciplinas.map(disciplina => <label className="caixa" key={disciplina.id}>
        <input type="checkbox" name="disciplinaIds" value={disciplina.id}
          defaultChecked={item?.disciplinaIds.includes(disciplina.id)} />{disciplina.nome}
      </label>)}
    </fieldset>}
    <div className="acoes"><button disabled={andamento || tipo === 'cursos' && !catalogo.disciplinas.length}>Salvar</button>
      {item && <button className="secundario" type="button" onClick={onCancelar}>Cancelar edição</button>}</div>
  </form>
}
