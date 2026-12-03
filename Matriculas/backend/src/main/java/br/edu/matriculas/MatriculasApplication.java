package br.edu.matriculas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class MatriculasApplication {
    public static void main(String[] args) {
        SpringApplication.run(MatriculasApplication.class, args);
    }
}
