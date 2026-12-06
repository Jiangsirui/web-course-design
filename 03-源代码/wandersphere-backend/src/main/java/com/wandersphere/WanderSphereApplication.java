package com.wandersphere;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.wandersphere.mapper")
public class WanderSphereApplication {

    public static void main(String[] args) {
        SpringApplication.run(WanderSphereApplication.class, args);
    }
}
