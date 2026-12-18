import "dotenv/config";

// Integration tests only ever touch the TEST database (olympus_test), never development data.
if (!process.env.TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret-0123";
