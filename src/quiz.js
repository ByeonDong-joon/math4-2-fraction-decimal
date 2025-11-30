export class QuizSystem {
    constructor(game) {
        this.game = game;
        this.questionEl = document.getElementById('quiz-question');
        this.optionsEl = document.getElementById('quiz-options');
    }

    startQuiz() {
        this.generateQuestion();
    }

    generateQuestion() {
        const types = ['fraction', 'decimal', 'decimalScale'];
        const type = types[Math.floor(Math.random() * types.length)];

        if (type === 'fraction') {
            this.generateFractionQuestion();
        } else if (type === 'decimal') {
            this.generateDecimalQuestion();
        } else {
            this.generateDecimalScaleQuestion();
        }
    }

    // Generate fraction addition/subtraction
    generateFractionQuestion() {
        const denom = [2, 3, 4, 5, 6, 8, 10][Math.floor(Math.random() * 7)];
        const isAddition = Math.random() < 0.5;

        let num1, num2;
        let operator;
        let answer;

        // Helper to generate a non-integer fraction numerator (numerator % denom != 0)
        const getFractionNumerator = (minMult = 1, maxMult = 4) => {
            let n;
            do {
                n = Math.floor(Math.random() * denom * maxMult) + denom * minMult;
            } while (n % denom === 0 || n === 0);
            return n;
        };

        // Helper to generate a natural number numerator (numerator % denom == 0)
        const getNaturalNumerator = (min = 1, max = 5) => {
            return (Math.floor(Math.random() * max) + min) * denom;
        };

        if (isAddition) {
            // Addition: Must be Fraction + Fraction
            num1 = getFractionNumerator(1, 3);
            num2 = getFractionNumerator(1, 3);
            operator = '+';
            answer = num1 + num2;
        } else {
            // Subtraction
            operator = '-';
            const isNaturalMinusFraction = Math.random() < 0.3;

            if (isNaturalMinusFraction) {
                // Natural - Fraction
                num1 = getNaturalNumerator(2, 5);
                // num2 must be fraction < num1
                let maxNum2 = num1 - 1;
                do {
                    num2 = Math.floor(Math.random() * maxNum2) + 1;
                } while (num2 % denom === 0 || num2 === 0);
            } else {
                // Fraction - Fraction
                num1 = getFractionNumerator(2, 4);
                // num2 < num1
                do {
                    num2 = Math.floor(Math.random() * (num1 - 1)) + 1;
                } while (num2 % denom === 0 || num2 === 0);
            }
            answer = num1 - num2;
        }

        this.questionEl.innerHTML = `
            ${this.renderFraction(num1, denom)} ${operator} ${this.renderFraction(num2, denom)} = ?
        `;

        const options = this.generateFractionOptions(answer, denom);
        this.renderOptions(options, answer, denom);
    }

    // Generate decimal addition/subtraction
    generateDecimalQuestion() {
        const isAddition = Math.random() < 0.5;
        let num1 = (Math.random() * 99 + 0.01).toFixed(2);
        let num2 = (Math.random() * 99 + 0.01).toFixed(2);

        // Ensure num1 >= num2 for subtraction to avoid negative results
        if (!isAddition && parseFloat(num1) < parseFloat(num2)) {
            [num1, num2] = [num2, num1];
        }

        const answer = isAddition
            ? (parseFloat(num1) + parseFloat(num2)).toFixed(2)
            : (parseFloat(num1) - parseFloat(num2)).toFixed(2);

        const operator = isAddition ? '+' : '-';
        this.questionEl.innerHTML = `${num1} ${operator} ${num2} = ?`;

        const options = this.generateDecimalOptions(parseFloat(answer));
        this.renderOptions(options, parseFloat(answer));
    }

    // Generate decimal scaling questions
    generateDecimalScaleQuestion() {
        const scales = [
            { text: '10배', mult: 10 },
            { text: '100배', mult: 100 },
            { text: '10분의 1', mult: 0.1 },
            { text: '100분의 1', mult: 0.01 }
        ];
        const scale = scales[Math.floor(Math.random() * scales.length)];

        let num;
        if (scale.mult === 0.01) {
            num = Math.floor(Math.random() * 99) + 1;
        } else if (scale.mult === 0.1) {
            num = (Math.floor(Math.random() * 990) + 10) / 10;
        } else {
            num = (Math.random() * 99 + 0.01).toFixed(2);
        }

        const answer = (parseFloat(num) * scale.mult).toFixed(2);

        this.questionEl.innerHTML = `${num}의 ${scale.text}은?`;

        const options = this.generateScalingOptions(parseFloat(num), parseFloat(answer));
        this.renderOptions(options, parseFloat(answer));
    }

    generateFractionOptions(answer, denom) {
        const options = [answer];
        let attempts = 0;
        while (options.length < 4 && attempts < 50) {
            const offset = Math.floor(Math.random() * 11) - 5; // -5 to 5
            if (offset === 0) continue;

            const wrong = answer + offset;
            if (wrong > 0 && !options.includes(wrong)) {
                options.push(wrong);
            }
            attempts++;
        }

        // Fallback
        while (options.length < 4) {
            const wrong = answer + options.length + 1;
            if (!options.includes(wrong)) options.push(wrong);
        }

        return options.sort(() => Math.random() - 0.5);
    }

    generateDecimalOptions(answer) {
        const options = [answer];
        let attempts = 0;
        while (options.length < 4 && attempts < 50) {
            const wrong = parseFloat((answer + (Math.random() - 0.5)).toFixed(2));
            if (wrong > 0 && !options.includes(wrong)) {
                options.push(wrong);
            }
            attempts++;
        }
        // Fallback
        while (options.length < 4) {
            const wrong = parseFloat((answer + (options.length + 1) * 0.1).toFixed(2));
            if (!options.includes(wrong)) options.push(wrong);
        }
        return options.sort(() => Math.random() - 0.5);
    }

    generateScalingOptions(num, answer) {
        const options = [answer];
        let attempts = 0;
        while (options.length < 4 && attempts < 50) {
            const wrong = parseFloat((answer * (Math.random() * 1.5 + 0.5)).toFixed(2));
            if (wrong > 0 && !options.includes(wrong)) {
                options.push(wrong);
            }
            attempts++;
        }
        // Fallback
        while (options.length < 4) {
            const wrong = parseFloat((answer + (options.length + 1) * 0.1).toFixed(2));
            if (!options.includes(wrong)) options.push(wrong);
        }
        return options.sort(() => Math.random() - 0.5);
    }

    renderFraction(numerator, denominator) {
        if (numerator >= denominator) {
            const whole = Math.floor(numerator / denominator);
            const remainder = numerator % denominator;
            if (remainder === 0) {
                return `<span class="whole">${whole}</span>`;
            }
            return `<span class="mixed-fraction">
                <span class="whole">${whole}</span>
                <span class="fraction"><span class="numerator">${remainder}</span><span class="denominator">${denominator}</span></span>
            </span>`;
        }
        return `<span class="fraction"><span class="numerator">${numerator}</span><span class="denominator">${denominator}</span></span>`;
    }

    formatNumber(num) {
        return parseFloat(num.toFixed(2)).toString();
    }

    renderOptions(options, correctAnswer, denom = null) {
        this.optionsEl.innerHTML = '';
        options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.className = 'quiz-option';

            if (denom !== null) {
                btn.innerHTML = this.renderFraction(opt, denom);
            } else {
                btn.innerText = this.formatNumber(opt);
            }

            const isCorrect = (denom !== null)
                ? (opt === correctAnswer)
                : (Math.abs(opt - correctAnswer) < 0.01);

            btn.onclick = () => this.checkAnswer(isCorrect);
            this.optionsEl.appendChild(btn);
        });
    }

    checkAnswer(isCorrect) {
        if (isCorrect) {
            this.game.money += 10;
            this.game.updateHUD();
        } else {
            this.game.lives -= 1;
            this.game.updateHUD();
            if (this.game.lives <= 0) {
                this.game.gameOver();
            }
        }
        this.generateQuestion();
    }
}
