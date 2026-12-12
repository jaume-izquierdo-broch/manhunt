import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  type LocationUpdatePayload,
  locationUpdateSchema,
  type MatchDto,
  type StartMatchInput,
  startMatchSchema,
} from '@manhunt/types';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { MatchLifecycleService } from './match-lifecycle.service.js';
import { PlayService } from './play.service.js';

/**
 * Starting and ending a match are REST; everything during it goes over
 * WebSocket, except the location sent while the app is in the background.
 */
@Controller('matches')
export class LiveMatchController {
  constructor(
    private readonly lifecycle: MatchLifecycleService,
    private readonly play: PlayService,
  ) {}

  /** LOBBY -> HIDING. Host only; the body is the host's position, the area's center. */
  @Post(':id/start')
  @HttpCode(200)
  start(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(startMatchSchema)) body: StartMatchInput,
  ): Promise<MatchDto> {
    return this.lifecycle.start(id, user.userId, body);
  }

  /** HIDING/ACTIVE -> FINISHED with no winner. Host only. */
  @Post(':id/end')
  @HttpCode(200)
  end(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<MatchDto> {
    return this.lifecycle.end(id, user.userId);
  }

  /** Leaves a match in progress. Not the host: they end it. */
  @Post(':id/leave')
  @HttpCode(204)
  leave(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.lifecycle.leave(id, user.userId);
  }

  /**
   * Same as the `location:update` event, for a phone in the background: the
   * OS wakes the app for each reading only for a moment, too short for a socket.
   */
  @Post(':id/location')
  @HttpCode(200)
  location(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(locationUpdateSchema))
    body: LocationUpdatePayload,
  ): Promise<{ at: string }> {
    return this.play.updateLocation(user.userId, id, body);
  }
}
