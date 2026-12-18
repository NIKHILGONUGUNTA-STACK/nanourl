package com.gonugunta.nanourl.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.gonugunta.nanourl.entity.User;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);
}
