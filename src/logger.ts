/**
 * Logger utility with colored console output using ANSI codes
 */

// ANSI color codes
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  white: '\x1b[37m',
};

export class Logger {
  constructor(private verbose: boolean = false) {}

  /**
   * Log informational messages
   */
  info(message: string): void {
    console.log(`${colors.blue}ℹ${colors.reset}`, message);
  }

  /**
   * Log success messages
   */
  success(message: string): void {
    console.log(`${colors.green}✓${colors.reset}`, message);
  }

  /**
   * Log warning messages
   */
  warn(message: string): void {
    console.log(`${colors.yellow}⚠${colors.reset}`, message);
  }

  /**
   * Log error messages
   */
  error(message: string): void {
    console.log(`${colors.red}✗${colors.reset}`, message);
  }

  /**
   * Log verbose/debug messages (only if verbose mode is enabled)
   */
  debug(message: string): void {
    if (this.verbose) {
      console.log(`${colors.gray}  ${message}${colors.reset}`);
    }
  }

  /**
   * Log summary messages (highlighted)
   */
  summary(message: string): void {
    console.log(`${colors.bold}${colors.cyan}${message}${colors.reset}`);
  }

  /**
   * Log section headers
   */
  header(message: string): void {
    console.log(`\n${colors.bold}${colors.white}${message}${colors.reset}`);
    console.log(`${colors.gray}${'='.repeat(message.length)}${colors.reset}`);
  }

  /**
   * Log separator line
   */
  separator(): void {
    console.log(`${colors.gray}${'─'.repeat(50)}${colors.reset}`);
  }

  /**
   * Enable verbose mode
   */
  setVerbose(verbose: boolean): void {
    this.verbose = verbose;
  }
}
