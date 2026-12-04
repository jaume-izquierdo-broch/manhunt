import { Inject } from '@nestjs/common';

export const REDIS = Symbol('REDIS');
export const REDIS_OPTIONS = Symbol('REDIS_OPTIONS');

export const InjectRedis = () => Inject(REDIS);
export const InjectRedisOptions = () => Inject(REDIS_OPTIONS);
