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

describe('Maven packages read from the jar', () => {
  it('lists the packages of the classes in a jar, without resources or META-INF', async () => {
    const { packagesFromJarListing } = await import('../src/security/integrator');
    const pkgs = packagesFromJarListing([
      'org/apache/catalina/startup/Tomcat.class',
      'org/apache/catalina/startup/Bootstrap.class',
      'org/apache/catalina/core/StandardContext.class',
      'META-INF/versions/9/module-info.class',
      'org/apache/catalina/startup/tomcat-messages.properties',
      'org/apache/catalina/startup/',
    ]);
    expect([...pkgs].sort()).toEqual(['org.apache.catalina.core', 'org.apache.catalina.startup']);
  });

  it('matches a package that does not start with the groupId, through the jar', async () => {
    const { DependencyGraphIntegrator } = await import('../src/security/integrator');
    const match2 = (specifier: string, deps: Record<string, string>, packages: Record<string, string[]>) =>
      (DependencyGraphIntegrator.prototype as any).matchImportToDependency(
        specifier,
        new Map(Object.entries(deps)),
        new Map(Object.entries(packages).map(([id, pkgs]) => [id, new Set(pkgs)])),
      );
    const tomcat = { 'org.apache.tomcat.embed:tomcat-embed-core': 'dep:tomcat' };
    // Without the jar, the groupId rule cannot link org.apache.catalina
    expect(match2('org.apache.catalina.startup.Tomcat', tomcat, {})).toBeNull();
    // With the jar's packages it does
    expect(match2('org.apache.catalina.startup.Tomcat', tomcat, { 'dep:tomcat': ['org.apache.catalina.startup'] })).toBe('dep:tomcat');
    // A class of a package the jar does not provide is not linked to it
    expect(match2('org.apache.catalina.Other', tomcat, { 'dep:tomcat': ['org.apache.catalina.startup'] })).toBeNull();
  });

  it('prefers the dependency whose jar has the longest matching package', async () => {
    const { DependencyGraphIntegrator } = await import('../src/security/integrator');
    const deps = { 'org.a:one': 'dep:one', 'org.b:two': 'dep:two' };
    const packages = { 'dep:one': ['org.shared'], 'dep:two': ['org.shared.deep'] };
    const result = (DependencyGraphIntegrator.prototype as any).matchImportToDependency(
      'org.shared.deep.Thing', new Map(Object.entries(deps)),
      new Map(Object.entries(packages).map(([id, p]) => [id, new Set(p)])),
    );
    expect(result).toBe('dep:two');
  });
});

describe('local jar lookup for Maven and Gradle', () => {
  it('finds the jar in ~/.m2 first, then in the Gradle cache under its hash directory', async () => {
    const fs = await import('fs');
    const os = await import('os');
    const path = await import('path');
    const { findLocalJar } = await import('../src/security/integrator');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-home-'));
    const saved = process.env.HOME;
    process.env.HOME = home;
    try {
      expect(findLocalJar('org.x', 'lib', '1.0')).toBeNull();

      const gradleDir = path.join(home, '.gradle', 'caches', 'modules-2', 'files-2.1', 'org.x', 'lib', '1.0', 'abc123');
      fs.mkdirSync(gradleDir, { recursive: true });
      fs.writeFileSync(path.join(gradleDir, 'lib-1.0.jar'), '');
      expect(findLocalJar('org.x', 'lib', '1.0')).toBe(path.join(gradleDir, 'lib-1.0.jar'));

      const mavenDir = path.join(home, '.m2', 'repository', 'org', 'x', 'lib', '1.0');
      fs.mkdirSync(mavenDir, { recursive: true });
      fs.writeFileSync(path.join(mavenDir, 'lib-1.0.jar'), '');
      expect(findLocalJar('org.x', 'lib', '1.0')).toBe(path.join(mavenDir, 'lib-1.0.jar'));
    } finally {
      process.env.HOME = saved;
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
