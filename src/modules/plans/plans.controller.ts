import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PlanResponseDto } from './dto/plan-response.dto';
import { PlansService } from './plans.service';

@ApiTags('Plans')
@Controller('plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active subscription plans' })
  @ApiResponse({ status: 200, type: [PlanResponseDto] })
  list(): Promise<PlanResponseDto[]> {
    return this.plansService.listActive();
  }
}
