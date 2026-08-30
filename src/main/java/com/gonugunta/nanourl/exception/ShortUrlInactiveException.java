package com.gonugunta.nanourl.exception;

public class ShortUrlInactiveException extends RuntimeException {

    public ShortUrlInactiveException() {
        super("Short URL is no longer active");
    }
}
