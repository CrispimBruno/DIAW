package br.edu.matriculas;

import org.springframework.data.mongodb.repository.MongoRepository;

interface UsuarioRepository extends MongoRepository<Usuario, String> {}
