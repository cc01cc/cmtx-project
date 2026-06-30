import { describe, expect, it } from "vitest";
import {
    detectStorageUrl,
    isAliyunOssUrl,
    isAwsS3Url,
    isSignedUrl,
    isStorageUrl,
    isTencentCosUrl,
} from "../src/url-detector.js";

describe("detectStorageUrl", () => {
    it("should detect Aliyun OSS URL", () => {
        const result = detectStorageUrl(
            "https://my-bucket.oss-cn-hangzhou.aliyuncs.com/images/photo.png",
        );
        expect(result.provider).toBe("aliyun");
        expect(result.urlType).toBe("aliyun_oss");
        expect(result.isSigned).toBe(false);
        expect(result.bucket).toBe("my-bucket");
        expect(result.region).toBe("cn-hangzhou");
        expect(result.key).toBe("images/photo.png");
    });

    it("should detect Aliyun OSS signed URL", () => {
        const result = detectStorageUrl(
            "https://my-bucket.oss-cn-hangzhou.aliyuncs.com/photo.png?OSSAccessKeyId=test&Expires=9999999999&Signature=abc",
        );
        expect(result.provider).toBe("aliyun");
        expect(result.urlType).toBe("aliyun_oss_signed");
        expect(result.isSigned).toBe(true);
    });

    it("should detect Tencent COS URL", () => {
        const result = detectStorageUrl(
            "https://example-1250000000.cos.ap-guangzhou.myqcloud.com/file.pdf",
        );
        expect(result.provider).toBe("tencent");
        expect(result.urlType).toBe("tencent_cos");
        expect(result.isSigned).toBe(false);
        expect(result.bucket).toBe("example");
        expect(result.region).toBe("ap-guangzhou");
    });

    it("should detect Tencent COS signed URL", () => {
        const result = detectStorageUrl(
            "https://my-bucket-1250000000.cos.ap-guangzhou.myqcloud.com/file.pdf?q-sign-algorithm=sha1&q-ak=test&q-sign-time=123456&q-signature=abc",
        );
        expect(result.provider).toBe("tencent");
        expect(result.urlType).toBe("tencent_cos_signed");
        expect(result.isSigned).toBe(true);
    });

    it("should detect AWS S3 URL", () => {
        const result = detectStorageUrl("https://my-bucket.s3.us-west-2.amazonaws.com/data.json");
        expect(result.provider).toBe("aws");
        expect(result.urlType).toBe("aws_s3");
        expect(result.isSigned).toBe(false);
        expect(result.bucket).toBe("my-bucket");
        expect(result.region).toBe("us-west-2");
    });

    it("should detect AWS S3 signed URL", () => {
        const result = detectStorageUrl(
            "https://my-bucket.s3.us-west-2.amazonaws.com/data.json?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=test&X-Amz-Signature=abc",
        );
        expect(result.provider).toBe("aws");
        expect(result.urlType).toBe("aws_s3_signed");
        expect(result.isSigned).toBe(true);
    });

    it("should detect custom domain with options", () => {
        const result = detectStorageUrl("https://images.example.com/photo.png", {
            customDomains: ["images.example.com"],
        });
        expect(result.provider).toBe("unknown");
        expect(result.urlType).toBe("custom_domain");
        expect(result.customDomain).toBe("images.example.com");
        expect(result.key).toBe("photo.png");
    });

    it("should map custom domain to provider", () => {
        const result = detectStorageUrl("https://cdn.myapp.com/photo.png", {
            customDomains: ["cdn.myapp.com"],
            domainProviderMap: { "cdn.myapp.com": "aliyun" },
        });
        expect(result.provider).toBe("aliyun");
        expect(result.urlType).toBe("custom_domain");
        expect(result.customDomain).toBe("cdn.myapp.com");
    });

    it("should match custom domain subdomain", () => {
        const result = detectStorageUrl("https://region1.cdn.myapp.com/photo.png", {
            customDomains: ["cdn.myapp.com"],
        });
        expect(result.urlType).toBe("custom_domain");
        expect(result.customDomain).toBe("cdn.myapp.com");
    });

    it("should return OTHER for unknown URL", () => {
        const result = detectStorageUrl("https://example.com/page.html");
        expect(result.provider).toBe("unknown");
        expect(result.urlType).toBe("other");
        expect(result.isSigned).toBe(false);
    });

    it("should handle URL with trailing slash path", () => {
        const result = detectStorageUrl("https://my-bucket.oss-cn-hangzhou.aliyuncs.com/");
        expect(result.key).toBeUndefined();
    });

    it("should handle root path", () => {
        const result = detectStorageUrl("https://my-bucket.oss-cn-hangzhou.aliyuncs.com");
        expect(result.key).toBeUndefined();
    });

    it("should detect signed provider before domain provider", () => {
        const result = detectStorageUrl(
            "https://unknown.example.com/photo.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=test&X-Amz-Signature=abc",
        );
        expect(result.provider).toBe("aws");
        expect(result.isSigned).toBe(true);
    });

    it("should handle tencentcos.cn domain", () => {
        const result = detectStorageUrl(
            "https://my-bucket-1250000000.cos.ap-shanghai.tencentcos.cn/file.txt",
        );
        expect(result.provider).toBe("tencent");
        expect(result.region).toBe("ap-shanghai");
    });

    it("should return key from pathname", () => {
        const result = detectStorageUrl("https://my-bucket.oss-cn-hangzhou.aliyuncs.com/a/b/c.txt");
        expect(result.key).toBe("a/b/c.txt");
    });
});

describe("isSignedUrl", () => {
    it("should return true for Aliyun signed URL", () => {
        expect(
            isSignedUrl(
                "https://bucket.oss-cn-hangzhou.aliyuncs.com/f.png?OSSAccessKeyId=ak&Expires=0&Signature=sig",
            ),
        ).toBe(true);
    });

    it("should return true for Tencent signed URL", () => {
        expect(
            isSignedUrl(
                "https://bucket.cos.ap-guangzhou.myqcloud.com/f.png?q-sign-algorithm=sha1&q-ak=ak&q-sign-time=0&q-signature=sig",
            ),
        ).toBe(true);
    });

    it("should return true for AWS signed URL", () => {
        expect(
            isSignedUrl(
                "https://bucket.s3.amazonaws.com/f.png?X-Amz-Algorithm=sha&X-Amz-Credential=cred&X-Amz-Signature=sig",
            ),
        ).toBe(true);
    });

    it("should return false for unsigned URL", () => {
        expect(isSignedUrl("https://bucket.oss-cn-hangzhou.aliyuncs.com/f.png")).toBe(false);
    });

    it("should return false for invalid URL", () => {
        expect(isSignedUrl("not-a-url")).toBe(false);
    });
});

describe("isStorageUrl", () => {
    it("should return true for Aliyun OSS URL", () => {
        expect(isStorageUrl("https://bucket.oss-cn-hangzhou.aliyuncs.com/f.png")).toBe(true);
    });

    it("should return true for custom domain", () => {
        expect(
            isStorageUrl("https://cdn.example.com/f.png", { customDomains: ["cdn.example.com"] }),
        ).toBe(true);
    });

    it("should return false for unknown URL", () => {
        expect(isStorageUrl("https://example.com/page.html")).toBe(false);
    });
});

describe("isAliyunOssUrl", () => {
    it("should return true for Aliyun URL", () => {
        expect(isAliyunOssUrl("https://bucket.oss-cn-hangzhou.aliyuncs.com/f.png")).toBe(true);
    });

    it("should return false for Tencent URL", () => {
        expect(isAliyunOssUrl("https://bucket-1.cos.ap-guangzhou.myqcloud.com/f.png")).toBe(false);
    });

    it("should return false for unknown URL", () => {
        expect(isAliyunOssUrl("https://example.com/f.png")).toBe(false);
    });
});

describe("isTencentCosUrl", () => {
    it("should return true for Tencent URL", () => {
        expect(isTencentCosUrl("https://bucket-1.cos.ap-guangzhou.myqcloud.com/f.png")).toBe(true);
    });

    it("should return false for AWS URL", () => {
        expect(isTencentCosUrl("https://bucket.s3.amazonaws.com/f.png")).toBe(false);
    });
});

describe("isAwsS3Url", () => {
    it("should return true for AWS URL", () => {
        expect(isAwsS3Url("https://bucket.s3.us-east-1.amazonaws.com/f.png")).toBe(true);
    });

    it("should return false for Aliyun URL", () => {
        expect(isAwsS3Url("https://bucket.oss-cn-hangzhou.aliyuncs.com/f.png")).toBe(false);
    });
});
