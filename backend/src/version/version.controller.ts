import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/current-user';

export interface ApiVersion {
  version: string;
}

// Read, not imported: a file outside src/ would move the build to dist/src.
function readVersion(): string {
  const path = join(process.cwd(), 'package.json');
  const { version } = JSON.parse(readFileSync(path, 'utf-8')) as {
    version?: string;
  };
  if (!version) throw new Error(`package.json has no version (${path})`);
  return version;
}

@Public()
@Controller('version')
export class VersionController {
  private readonly release: ApiVersion = { version: readVersion() };

  @Get()
  current(): ApiVersion {
    return this.release;
  }
}
