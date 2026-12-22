import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums/user-role.enum';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CheckoutService } from './checkout.service';
import { CheckoutResponseDto } from './dto/checkout-response.dto';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@Roles(UserRole.USER)
@Controller('subscriptions')
export class BillingController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @ApiOperation({
    summary: 'Create an order and payment, then return the checkout URL',
  })
  @ApiResponse({ status: 201, type: CheckoutResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid body or plan is inactive' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  @ApiResponse({
    status: 409,
    description: 'Live subscription or pending checkout',
  })
  subscribe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSubscriptionDto,
  ): Promise<CheckoutResponseDto> {
    return this.checkoutService.subscribe(user.sub, dto.planId);
  }
}
