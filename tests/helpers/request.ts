/**
 * Supertest Request Helper
 *
 * Creates a supertest agent from the Express app for integration tests.
 * Sets default headers and provides helpers for authenticated requests.
 *
 * Usage:
 *   import { getRequest, getAuthRequest } from "../helpers/request";
 *   const res = await getAuthRequest(token).get("/api/health");
 */

import request from "supertest";
import { createApp } from "../../src/app";

const app = createApp();

/** Unauthenticated supertest agent. */
export function getRequest() {
  return request(app);
}

/** Supertest agent with a pre-set Authorization header. */
export function getAuthRequest(token: string) {
  return {
    get: (url: string) =>
      request(app).get(url).set("Authorization", `Bearer ${token}`),
    post: (url: string) =>
      request(app).post(url).set("Authorization", `Bearer ${token}`),
    put: (url: string) =>
      request(app).put(url).set("Authorization", `Bearer ${token}`),
    delete: (url: string) =>
      request(app).delete(url).set("Authorization", `Bearer ${token}`),
  };
}
