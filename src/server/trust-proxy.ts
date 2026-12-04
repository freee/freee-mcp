/**
 * Express `trust proxy` setting for the remote (HTTP) servers.
 *
 * Requests can pass through several reverse proxies with private or loopback
 * addresses, and the number of hops is not fixed. A hop count such as `1`
 * returns one of those proxies as `req.ip`.
 *
 * Trusting the loopback and private address ranges makes Express skip every
 * proxy from the right of X-Forwarded-For and stop at the first public address,
 * which is the client address seen by the outermost proxy. Entries a client puts
 * in X-Forwarded-For itself stay to the left of that address and are ignored.
 *
 * - loopback: 127.0.0.0/8, ::1/128
 * - uniquelocal: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, fc00::/7
 */
export const TRUST_PROXY: string[] = ['loopback', 'uniquelocal'];
