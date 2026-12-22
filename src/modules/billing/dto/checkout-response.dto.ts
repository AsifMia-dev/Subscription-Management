import { ApiProperty } from '@nestjs/swagger';

export class CheckoutResponseDto {
  @ApiProperty()
  orderId: string;

  @ApiProperty()
  paymentId: string;

  @ApiProperty({
    example:
      'http://localhost:3000/api/v1/payments/gateway/callback?paymentId=...&outcome=success',
  })
  checkoutUrl: string;
}
