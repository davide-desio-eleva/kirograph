import { describe, it, expect } from 'vitest';
import { DependencyGraphIntegrator } from '../src/security/integrator';

// The matcher is private and uses no instance state: call it directly.
const match = (specifier: string, deps: Record<string, string>): string | null =>
  (DependencyGraphIntegrator.prototype as any).matchImportToDependency(specifier, new Map(Object.entries(deps)));

describe('Java imports to Maven dependencies', () => {
  const deps = { 'org.springframework:spring-beans': 'dep:spring-beans' };

  it('matches a package under the groupId of a Maven dependency', () => {
    expect(match('org.springframework.beans.factory.BeanFactory', deps)).toBe('dep:spring-beans');
  });

  it('matches an import equal to the groupId', () => {
    expect(match('org.springframework', deps)).toBe('dep:spring-beans');
  });

  it('does not match on a partial word of the groupId', () => {
    expect(match('org.spring.Thing', deps)).toBeNull();
    expect(match('org.springframeworkx.Thing', deps)).toBeNull();
  });

  it('prefers the longest matching groupId', () => {
    const both = { 'org.apache:commons': 'dep:commons', 'org.apache.logging.log4j:log4j-core': 'dep:log4j' };
    expect(match('org.apache.logging.log4j.LogManager', both)).toBe('dep:log4j');
    expect(match('org.apache.commons.io.IOUtils', both)).toBe('dep:commons');
  });

  it('does not match npm or Go names through the Maven rule', () => {
    expect(match('lodash.debounce', { lodash: 'dep:npm-lodash' })).toBeNull();
    expect(match('github.com/gin-gonic/gin', { 'github.com:x': 'dep:x' })).toBeNull();
  });

  it('keeps the exact npm match working', () => {
    expect(match('express', { express: 'dep:npm-express' })).toBe('dep:npm-express');
  });
});
