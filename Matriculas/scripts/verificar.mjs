import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { setTimeout as esperar } from 'node:timers/promises'

const base = process.env.MATRICULAS_TESTE_URL || 'http://127.0.0.1:8080'
const senhaSecretaria = process.env.SECRETARIA_SENHA
if (!senhaSecretaria) throw new Error('Defina SECRETARIA_SENHA no ambiente para rodar a verificação.')
const senhaTeste = randomBytes(15).toString('base64url')
const prefixo = 'qa-' + randomUUID().slice(0, 8)
const id = sufixo => prefixo + '-' + sufixo

class Sessao {
  cookies = new Map()
  csrf = null

  async chamar(rota, status, { method = 'GET', dados, semCsrf = false } = {}) {
    const headers = { Accept: 'application/json' }
    if (method !== 'GET' && !semCsrf) {
      this.csrf ??= (await this.chamar('/auth/csrf', 200)).dados
      headers[this.csrf.headerName] = this.csrf.token
    }
    if (this.cookies.size) {
      headers.Cookie = [...this.cookies.entries()].map(([nome, valor]) => nome + '=' + valor).join('; ')
    }
    const body = dados instanceof URLSearchParams ? dados : dados === undefined ? undefined : JSON.stringify(dados)
    if (body && !(body instanceof URLSearchParams)) headers['Content-Type'] = 'application/json'
    const resposta = await fetch(base + '/api' + rota, { method, headers, body, redirect: 'manual' })
    for (const cookie of resposta.headers.getSetCookie()) {
      const par = cookie.split(';')[0]
      const separador = par.indexOf('=')
      this.cookies.set(par.slice(0, separador), par.slice(separador + 1))
    }
    if (rota === '/auth/entrar' || rota === '/auth/sair') this.csrf = null
    const texto = await resposta.text()
    if (status !== null) assert.equal(resposta.status, status, method + ' ' + rota + ' ' + texto)
    let corpo
    if (texto) corpo = JSON.parse(texto)
    return { status: resposta.status, dados: corpo }
  }

  async entrar(login, senha, perfil) {
    await this.chamar('/auth/entrar', perfil ? 204 : 401, {
      method: 'POST', dados: new URLSearchParams({ username: login, password: senha }),
    })
    if (perfil) {
      const { dados } = await this.chamar('/auth/eu', 200)
      assert.equal(dados.login, login)
      assert.equal(dados.perfil, perfil)
      assert.equal(dados.senhaHash, undefined)
    }
    return this
  }
}

const secretaria = new Sessao()
const prefixoSecretaria = '/secretaria'
const prefixoAluno = '/aluno/semestres/'
const prefixoProfessor = '/professor/semestres/'
const catalogo = (rota, dados, editar = false) =>
  secretaria.chamar(prefixoSecretaria + rota, editar ? 200 : 201, { method: editar ? 'PUT' : 'POST', dados })
const matricular = (aluno, semestre, primeiras, alternativas = [], status = 200) =>
  aluno.chamar(prefixoAluno + semestre + '/inscricao', status, { method: 'PUT', dados: { primeiras, alternativas } })
const ofertaIds = Array.from('abcdefg', letra => id(letra))
const [a, b, c, d, e, f, g] = ofertaIds
const professor1 = id('prof1')
const professor2 = id('prof2')
const curso = id('curso')
const agora = () => Date.now()
const iso = millis => new Date(millis).toISOString()

await secretaria.chamar('/auth/eu', 401)
await secretaria.entrar('secretaria', senhaTeste, null)
await secretaria.entrar('secretaria', senhaSecretaria, 'SECRETARIA')
await secretaria.chamar('/aluno/semestres', 403)
await secretaria.chamar('/professor/semestres', 403)
await secretaria.chamar('/secretaria/disciplinas', 403, { method: 'POST', semCsrf: true, dados: {} })

for (const codigo of ofertaIds) {
  await catalogo('/disciplinas', { id: codigo, nome: 'Disciplina ' + codigo, creditos: 4 })
}
await catalogo('/disciplinas/' + a, { id: a, nome: 'Disciplina revisada ' + a, creditos: 6 }, true)
await catalogo('/cursos', { id: curso, nome: 'Curso de teste', creditos: 160, disciplinaIds: ofertaIds })
await catalogo('/cursos/' + curso, { id: curso, nome: 'Curso revisado', creditos: 180, disciplinaIds: ofertaIds }, true)
await catalogo('/pessoas', { login: professor1, nome: 'Professor de teste', perfil: 'PROFESSOR', senha: senhaTeste })
await catalogo('/pessoas', { login: professor2, nome: 'Outro professor', perfil: 'PROFESSOR', senha: senhaTeste })
const professor = await new Sessao().entrar(professor1, senhaTeste, 'PROFESSOR')
const outroProfessor = await new Sessao().entrar(professor2, senhaTeste, 'PROFESSOR')
await professor.chamar('/secretaria/catalogo', 403)

const alunos = []
for (let indice = 0; indice < 61; indice += 6) {
  const lote = Array.from({ length: Math.min(6, 61 - indice) }, (_, posicao) => indice + posicao)
  // As requisições paralelas compartilham um token CSRF já carregado da secretaria.
  alunos.push(...await Promise.all(lote.map(async numero => {
    const login = id('aluno-' + numero)
    await catalogo('/pessoas', { login, nome: 'Aluno ' + numero, perfil: 'ALUNO', cursoId: curso, senha: senhaTeste })
    return new Sessao().entrar(login, senhaTeste, 'ALUNO')
  })))
}
const [aluno, segundo, terceiro, quarto, quinto, sexto] = alunos
await aluno.chamar('/secretaria/catalogo', 403)
await aluno.chamar('/professor/semestres', 403)
await catalogo('/pessoas/' + id('aluno-0'),
  { login: id('aluno-0'), nome: 'Aluno revisado', perfil: 'ALUNO', cursoId: curso, senha: null }, true)
await aluno.chamar('/auth/eu', 200).then(({ dados }) => assert.equal(dados.nome, 'Aluno revisado'))
console.log('OK — Login dos três perfis, credenciais inválidas, autorização, CSRF e manutenção do catálogo.')

const criarSemestre = (codigo, inicio, fim) => catalogo('/semestres', {
  id: codigo, inicio: iso(inicio), fim: iso(fim),
  ofertas: ofertaIds.map(disciplinaId => ({
    disciplinaId, professorId: disciplinaId === g ? professor2 : professor1,
  })),
})
const futuro = id('futuro')
await criarSemestre(futuro, agora() + 600_000, agora() + 720_000)
await matricular(aluno, futuro, [a], [], 409)
await aluno.chamar(prefixoAluno + futuro + '/inscricao', 409, { method: 'DELETE' })
await secretaria.chamar(prefixoSecretaria + '/semestres/' + futuro + '/fechamento', 409, { method: 'POST' })

const lotacao = id('vagas')
await criarSemestre(lotacao, agora() - 30_000, agora() + 600_000)
await matricular(aluno, lotacao, [a, b, c, d, e], [], 400)
await matricular(aluno, lotacao, [a], [e, f, g], 400)
await matricular(aluno, lotacao, [a], [a], 400)
await matricular(aluno, lotacao, [a], [id('inexistente')], 400)
const { dados: inscricao } = await matricular(aluno, lotacao, [a, b, c, d], [e, f])
assert.deepEqual(inscricao.confirmadas, [a, b, c, d])
assert.deepEqual(inscricao.alternativas, [e, f])
assert.equal(inscricao.recibo.motivo, 'INSCRICAO')
assert.deepEqual(inscricao.recibo.ofertaIds, [a, b, c, d])
const repetida = await matricular(aluno, lotacao, [a, b, c, d], [e, f])
assert.equal(repetida.dados.recibo.protocolo, inscricao.recibo.protocolo)
const ajuste = await matricular(aluno, lotacao, [a, b, c], [f, e])
assert.equal(ajuste.dados.recibo.motivo, 'AJUSTE')
assert.deepEqual(ajuste.dados.recibo.ofertaIds, [a, b, c])
assert.equal(ajuste.dados.recibo.revisao, 2)

const turma = prefixoProfessor + lotacao + '/ofertas/'
const { dados: lista } = await professor.chamar(turma + a + '/alunos', 200)
assert.deepEqual(lista.map(item => item.login), [id('aluno-0')])
await professor.chamar(turma + g + '/alunos', 403)
await outroProfessor.chamar(turma + a + '/alunos', 403)
await aluno.chamar(prefixoAluno + lotacao + '/inscricao?alunoId=' + id('aluno-1'), 200)
  .then(({ dados }) => assert.equal(dados.inscricao.alunoId, id('aluno-0')))
const propria = await segundo.chamar(prefixoAluno + lotacao + '/inscricao', 200)
assert.equal(propria.dados.inscricao, null)
console.log('OK — Janela futura, limites de 4 + 2, duplicatas, ajuste parcial, inscrição própria e lista do professor.')

for (let inicio = 1; inicio < 59; inicio += 8) {
  await Promise.all(alunos.slice(inicio, Math.min(inicio + 8, 59)).map(pessoa => matricular(pessoa, lotacao, [a])))
}
let resultado = await professor.chamar(turma + a + '/alunos', 200)
assert.equal(resultado.dados.length, 59)
const concorrentes = alunos.slice(59, 61)
const disputa = await Promise.all(concorrentes.map(pessoa => matricular(pessoa, lotacao, [a], [], null)))
assert.deepEqual(disputa.map(item => item.status).sort(), [200, 409])
assert.match(disputa.find(item => item.status === 409).dados.mensagem, /60 vagas/)
resultado = await professor.chamar(turma + a + '/alunos', 200)
assert.equal(resultado.dados.length, 60)
const { dados: cancelamento } = await aluno.chamar(prefixoAluno + lotacao + '/inscricao', 200, { method: 'DELETE' })
assert.equal(cancelamento.cancelada, true)
assert.equal(cancelamento.recibo.motivo, 'CANCELAMENTO')
assert.deepEqual(cancelamento.recibo.ofertaIds, [])
const cancelamentoRepetido = await aluno.chamar(prefixoAluno + lotacao + '/inscricao', 200, { method: 'DELETE' })
assert.equal(cancelamentoRepetido.dados.recibo.protocolo, cancelamento.recibo.protocolo)
await matricular(concorrentes[disputa.findIndex(item => item.status === 409)], lotacao, [a])
resultado = await professor.chamar(turma + a + '/alunos', 200)
assert.equal(resultado.dados.length, 60)
assert.equal(resultado.dados.some(item => item.login === id('aluno-0')), false)
console.log('OK — A 60ª vaga foi ocupada; o pedido concorrente para a 61ª foi recusado. Cancelar liberou a vaga.')

const fechamento = id('fechar')
const fim = agora() + 15_000
await criarSemestre(fechamento, agora() - 30_000, fim)
await matricular(aluno, fechamento, [a, b, c, d], [f, e])
await matricular(segundo, fechamento, [a, b, c, e])
await matricular(terceiro, fechamento, [b, c, d, e])
await matricular(quarto, fechamento, [d, e, f])
await matricular(quinto, fechamento, [f])
await matricular(sexto, fechamento, [f])
const secretariaSemestres = prefixoSecretaria + '/semestres'
async function estadoFechamento() {
  const { dados } = await secretaria.chamar(secretariaSemestres, 200)
  return dados.find(item => item.id === fechamento)
}
await esperar(Math.max(0, fim - agora() + 100))
await matricular(aluno, fechamento, [b], [], 409)
await aluno.chamar(prefixoAluno + fechamento + '/inscricao', 409, { method: 'DELETE' })
let semestre
const prazo = agora() + 12_000
while (agora() < prazo) {
  semestre = await estadoFechamento()
  if (semestre.estado === 'FECHADO') break
  await esperar(350)
}
assert.equal(semestre.estado, 'FECHADO', 'O agendador deve fechar o semestre vencido.')
assert.equal(semestre.ofertas.find(item => item.id === a).estado, 'CANCELADA')
assert.equal(semestre.ofertas.find(item => item.id === a).matriculados, 0)
assert.equal(semestre.ofertas.find(item => item.id === b).estado, 'ATIVA')
assert.equal(semestre.ofertas.find(item => item.id === b).matriculados, 3)
assert.equal(semestre.ofertas.find(item => item.id === f).matriculados, 4)
const final = await aluno.chamar(prefixoAluno + fechamento + '/inscricao', 200)
assert.deepEqual(final.dados.inscricao.confirmadas, [b, c, d, f])
const cobrancas = await secretaria.chamar(secretariaSemestres + '/' + fechamento + '/cobrancas', 200)
const reciboFinal = cobrancas.dados.find(item => item.alunoId === id('aluno-0')).recibo
assert.equal(reciboFinal.motivo, 'FECHAMENTO')
assert.deepEqual(reciboFinal.ofertaIds, [b, c, d, f])
await secretaria.chamar(secretariaSemestres + '/' + fechamento + '/fechamento', 200, { method: 'POST' })
const repeticao = await aluno.chamar(prefixoAluno + fechamento + '/inscricao', 200)
assert.equal(repeticao.dados.inscricao.recibo.protocolo, reciboFinal.protocolo)
await aluno.chamar('/auth/sair', 204, { method: 'POST' })
await aluno.chamar('/auth/eu', 401)
console.log('OK — Fechamento automático, idempotência, casos de 2 e 3, promoção em ordem, prazo e recibos.')
console.log('Verificação concluída. Prefixo dos registros criados: ' + prefixo)
