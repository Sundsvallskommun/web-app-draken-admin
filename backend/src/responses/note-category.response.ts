import ApiResponse from '@/interfaces/api-service.interface';
import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class NoteCategory {
  @IsString()
  id: string;
  @IsString()
  name: string;
  @IsString()
  @IsOptional()
  displayName?: string;
  @IsNumber()
  @IsOptional()
  sortOrder?: number;
  @IsBoolean()
  @IsOptional()
  deprecated?: boolean;
  @IsString()
  @IsOptional()
  namespace?: string;
  @IsString()
  @IsOptional()
  createdAt?: string;
  @IsString()
  @IsOptional()
  updatedAt?: string;
}

export class NoteCategoryDeleteApiResponse implements ApiResponse<boolean> {
  @IsBoolean()
  data: boolean;
  @IsString()
  message: string;
}

export class NoteCategoriesApiResponse implements ApiResponse<NoteCategory[]> {
  @ValidateNested({ each: true })
  @Type(() => NoteCategory)
  data: NoteCategory[];
  @IsString()
  message: string;
}

export class NoteCategoryApiResponse implements ApiResponse<NoteCategory> {
  @ValidateNested()
  @Type(() => NoteCategory)
  data: NoteCategory;
  @IsString()
  message: string;
}
