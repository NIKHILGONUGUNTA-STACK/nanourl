package com.gonugunta.nanourl;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class NanourlApplication {

	public static void main(String[] args) {
		SpringApplication.run(NanourlApplication.class, args);
	}

}
