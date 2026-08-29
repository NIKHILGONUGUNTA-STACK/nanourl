package com.gonugunta.nanourl.exception;

public class ShortUrlExpiredException extends RuntimeException {

    public ShortUrlExpiredException() {
        super("Short URL has expired");
    }
}