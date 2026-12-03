const padrao = {
  401: 'Entre com seu usuário e senha para continuar.',
  403: 'A operação foi recusada. Confira seu perfil de acesso.',
}

let csrf

export async function api(caminho, { method = 'GET', dados } = {}) {
  const headers = { Accept: 'application/json' }
  if (method !== 'GET') {
    csrf ??= await api('/auth/csrf')
    headers[csrf.headerName] = csrf.token
  }
  let body
  if (dados instanceof URLSearchParams) {
    body = dados
  } else if (dados !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(dados)
  }
  const resposta = await fetch('/api' + caminho, { method, headers, body })
  if (resposta.status === 401 || resposta.status === 403 || caminho === '/auth/entrar' || caminho === '/auth/sair') {
    csrf = undefined
  }
  if (resposta.status === 204) return null
  const json = resposta.headers.get('content-type')?.includes('application/json')
    ? await resposta.json() : null
  if (!resposta.ok) {
    const mensagem = caminho === '/auth/entrar' && resposta.status === 401 ? 'Usuário ou senha inválidos.' : null
    const erro = new Error(mensagem || json?.mensagem || padrao[resposta.status] || 'Não foi possível concluir a operação.')
    erro.status = resposta.status
    throw erro
  }
  return json
}
