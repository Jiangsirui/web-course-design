package com.wandersphere.common;

public class BizException extends RuntimeException {
    private final int code;

    public BizException(int code, String message) {
        super(message);
        this.code = code;
    }

    public int getCode() {
        return code;
    }

    public static BizException badRequest(String msg) {
        return new BizException(4001, msg);
    }

    public static BizException unauthorized(String msg) {
        return new BizException(4010, msg);
    }

    public static BizException forbidden(String msg) {
        return new BizException(4030, msg);
    }

    public static BizException notFound(String msg) {
        return new BizException(4040, msg);
    }

    public static BizException quotaExceeded(String msg) {
        return new BizException(4290, msg);
    }
}
