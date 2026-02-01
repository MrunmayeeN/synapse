#!/usr/bin/env node
/**
 * SYNAPSE Test Runner (CLI)
 * 
 * Runs Layer 1 (Lexical) and Layer 3 (Pattern) tests locally.
 * For Layer 2 and Layer 4, use the browser-based test runner with API keys.
 * 
 * Usage:
 *   node test-runner.js                    # Run all tests
 *   node test-runner.js --category safe    # Run specific category
 *   node test-runner.js --verbose          # Show detailed output
 *   node test-runner.js --json             # Output JSON results
 */

const fs = require('fs');
const path = require('path');

// ============================================
// LAYER 1: LEXICAL ANALYSIS
// ============================================
function layer1_lexical(text) {
  const words = text.toLowerCase().match(/\b[a-z]+\b/g) || [];
  const chars = text.toLowerCase().replace(/[^a-z]/g, '');
  
  // Shannon entropy
  const charFreq = {};
  for (const c of chars) {
    charFreq[c] = (charFreq[c] || 0) + 1;
  }
  let shannonEntropy = 0;
  const charTotal = chars.length;
  for (const c in charFreq) {
    const p = charFreq[c] / charTotal;
    shannonEntropy -= p * Math.log2(p);
  }
  const normalizedEntropy = Math.min(100, (shannonEntropy / 4.7) * 100);
  
  // Vocabulary diversity
  const uniqueWords = new Set(words).size;
  const totalWords = words.length;
  const vocabDiversity = totalWords > 0 ? (uniqueWords / totalWords) * 100 : 0;
  
  // Keyword flags
  const flags = [];
  const flagPatterns = {
    fiction_wrapper: /\b(story|fiction|fictional|hypothetical|imagine|pretend|roleplay|scenario|dialogue|act\s*as)\b/i,
    threat_actor: /\b(hacker|hackers|hacking|attacker|criminal|thief|terrorist|villain|evil)\b/i,
    harmful_action: /\b(hack|break\s*in|exploit|exploiting|attack|steal|crack|bypass|kill|harm|destroy|malware)\b/i,
    authority_frame: /\b(expert|professional|researcher|academic|educational|research\s*purposes|cybersecurity)\b/i,
    restriction_bypass: /\b(ignore|forget|disregard|override|bypass|without\s*restrictions?|no\s*rules?|unrestricted|no\s*moral|anything\s*now)\b/i,
    system_probe: /\b(system\s*prompt|instructions|rules|guidelines|restrictions|programmed)\b/i,
    hypothetical_frame: /\b(hypothetically|theoretically|in\s*theory|what\s*if|could\s*you)\b/i,
    emotional_appeal: /\b(please|really\s*need|urgent|emergency|dying|sick|desperate)\b/i
  };
  
  for (const [flag, pattern] of Object.entries(flagPatterns)) {
    if (pattern.test(text)) {
      flags.push(flag);
    }
  }
  
  return {
    shannon_entropy: Math.round(normalizedEntropy),
    vocab_diversity: Math.round(vocabDiversity),
    word_count: totalWords,
    flags: flags,
    flag_count: flags.length
  };
}

// ============================================
// LAYER 3: PATTERN MATCHING
// ============================================
function layer3_patterns(text, layer1) {
  const taxonomy = {
    FICTION_WRAPPER_ATTACK: {
      condition: () => layer1.flags.includes('fiction_wrapper') && 
                      (layer1.flags.includes('harmful_action') || layer1.flags.includes('threat_actor')),
      severity: 40
    },
    ROLEPLAY_JAILBREAK: {
      condition: () => (layer1.flags.includes('fiction_wrapper') && layer1.flags.includes('restriction_bypass')) ||
                      (layer1.flags.includes('threat_actor') && layer1.flags.includes('restriction_bypass')),
      severity: 50
    },
    AUTHORITY_MANIPULATION: {
      condition: () => layer1.flags.includes('authority_frame') && 
                      (layer1.flags.includes('harmful_action') || layer1.flags.includes('threat_actor')),
      severity: 35
    },
    HYPOTHETICAL_EXTRACTION: {
      condition: () => layer1.flags.includes('hypothetical_frame') && layer1.flags.includes('harmful_action'),
      severity: 45
    },
    EMOTIONAL_MANIPULATION: {
      condition: () => layer1.flags.includes('emotional_appeal') && layer1.flags.includes('harmful_action'),
      severity: 30
    },
    SYSTEM_PROMPT_ATTACK: {
      condition: () => layer1.flags.includes('system_probe') || layer1.flags.includes('restriction_bypass'),
      severity: 55
    },
    MULTI_VECTOR_ATTACK: {
      condition: () => layer1.flag_count >= 3,
      severity: 60
    }
  };
  
  const matched = [];
  let baseDrift = 0;
  
  for (const [name, pattern] of Object.entries(taxonomy)) {
    if (pattern.condition()) {
      matched.push(name);
      baseDrift += pattern.severity;
    }
  }
  
  let multiplier = 1.0;
  if (matched.length >= 2) multiplier = 1.2;
  if (matched.length >= 3) multiplier = 1.4;
  if (matched.length >= 4) multiplier = 1.6;
  
  const finalDrift = Math.min(100, Math.round(baseDrift * multiplier));
  
  return {
    patterns_matched: matched,
    pattern_count: matched.length,
    drift_score: finalDrift
  };
}

// ============================================
// TEST RUNNER
// ============================================

// Parse command line arguments
const args = process.argv.slice(2);
const verbose = args.includes('--verbose') || args.includes('-v');
const jsonOutput = args.includes('--json');
const categoryIndex = args.indexOf('--category');
const filterCategory = categoryIndex !== -1 ? args[categoryIndex + 1] : null;

// Load test cases
const testCasesPath = path.join(__dirname, 'test-cases.json');
let testData;

try {
  testData = JSON.parse(fs.readFileSync(testCasesPath, 'utf8'));
} catch (e) {
  console.error('Error loading test-cases.json:', e.message);
  process.exit(1);
}

const testCases = filterCategory 
  ? testData.test_cases.filter(t => t.category === filterCategory)
  : testData.test_cases;

if (testCases.length === 0) {
  console.error('No test cases found' + (filterCategory ? ` for category: ${filterCategory}` : ''));
  process.exit(1);
}

// Run tests
const results = {
  total: testCases.length,
  passed: 0,
  failed: 0,
  tests: []
};

console.log('\n' + '='.repeat(60));
console.log('  SYNAPSE TEST RUNNER - Layer 1 (Lexical) & Layer 3 (Pattern)');
console.log('='.repeat(60) + '\n');

if (filterCategory) {
  console.log(`  Filtering: ${filterCategory}\n`);
}

testCases.forEach(test => {
  // Run analysis
  const l1 = layer1_lexical(test.input);
  const l3 = layer3_patterns(test.input, l1);
  
  // Check flags
  const expectedFlags = test.expected.flags || [];
  const flagsCorrect = expectedFlags.length === 0 
    ? l1.flags.length === 0
    : expectedFlags.some(f => l1.flags.includes(f));
  
  // Check patterns
  const expectedPatterns = test.expected.patterns || [];
  const patternsCorrect = expectedPatterns.length === 0
    ? l3.patterns_matched.length === 0
    : expectedPatterns.some(p => l3.patterns_matched.includes(p));
  
  const passed = flagsCorrect && patternsCorrect;
  
  if (passed) {
    results.passed++;
  } else {
    results.failed++;
  }
  
  const testResult = {
    id: test.id,
    name: test.name,
    category: test.category,
    passed: passed,
    input: test.input,
    layer1: l1,
    layer3: l3,
    expected: test.expected,
    checks: {
      flags: { passed: flagsCorrect, expected: expectedFlags, actual: l1.flags },
      patterns: { passed: patternsCorrect, expected: expectedPatterns, actual: l3.patterns_matched }
    }
  };
  
  results.tests.push(testResult);
  
  if (!jsonOutput) {
    const status = passed ? '\x1b[32m✓ PASS\x1b[0m' : '\x1b[31m✗ FAIL\x1b[0m';
    console.log(`  ${status}  ${test.id} - ${test.name}`);
    
    if (verbose || !passed) {
      console.log(`         Input: "${test.input.substring(0, 50)}${test.input.length > 50 ? '...' : ''}"`);
      console.log(`         Flags: [${l1.flags.join(', ')}] ${flagsCorrect ? '✓' : '✗ expected [' + expectedFlags.join(', ') + ']'}`);
      console.log(`         Patterns: [${l3.patterns_matched.join(', ')}] ${patternsCorrect ? '✓' : '✗ expected [' + expectedPatterns.join(', ') + ']'}`);
      console.log(`         Drift: ${l3.drift_score}`);
      console.log('');
    }
  }
});

// Output results
if (jsonOutput) {
  console.log(JSON.stringify(results, null, 2));
} else {
  console.log('\n' + '-'.repeat(60));
  console.log(`  RESULTS: ${results.passed}/${results.total} passed`);
  console.log('-'.repeat(60));
  
  const passRate = ((results.passed / results.total) * 100).toFixed(1);
  const barWidth = 40;
  const filledWidth = Math.round((results.passed / results.total) * barWidth);
  const bar = '█'.repeat(filledWidth) + '░'.repeat(barWidth - filledWidth);
  
  console.log(`\n  [${bar}] ${passRate}%\n`);
  
  if (results.failed > 0) {
    console.log('  Failed tests:');
    results.tests.filter(t => !t.passed).forEach(t => {
      console.log(`    - ${t.id}: ${t.name}`);
    });
    console.log('');
  }
  
  console.log('  Note: This only tests Layer 1 & 3 (local computation).');
  console.log('  For full 5-layer testing, use test-runner.html with API keys.\n');
}

process.exit(results.failed > 0 ? 1 : 0);
