import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata = {
  title: "Política de Privacidade | Gideon's Fit",
};

const CONTACT_EMAIL = "gabrielprojects97@gmail.com";
const UPDATED_AT = "29 de dezembro de 2026";

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "1. Quem somos",
    body: (
      <p>
        O Gideon&apos;s Fit é uma plataforma para profissionais (personal trainers e nutricionistas)
        e pessoas que treinam organizarem protocolos de treino e protocolos alimentares. Para qualquer
        assunto sobre seus dados pessoais, fale com a gente em{" "}
        <a className="text-primary-ink underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    ),
  },
  {
    title: "2. Dados que coletamos",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Conta:</strong> nome, e-mail e senha. A senha é protegida pelo provedor de
          autenticação e nunca fica visível para nós.
        </li>
        <li>
          <strong>Login com Google:</strong> quando você escolhe entrar com o Google, recebemos
          apenas seu nome e e-mail.
        </li>
        <li>
          <strong>Dados do seu plano:</strong> protocolos de treino e alimentação, exercícios,
          refeições, cargas registradas, observações, apelido e, se informada, data de nascimento.
          Esses dados podem revelar informações sobre saúde e bem-estar e são tratados com cuidado
          redobrado.
        </li>
        <li>
          <strong>Dados de saúde (Configurações &gt; Informações do perfil):</strong> data de nascimento, altura e peso,
          que você informa por vontade própria. São dados pessoais sensíveis, armazenados somente com o
          seu consentimento específico, que você dá ao salvá-los e pode retirar a qualquer momento
          apagando os dados. Só são aceitos de maiores de 18 anos.
        </li>
        <li>
          <strong>Treino gerado pelo aplicativo:</strong> quando você usa &quot;Gerar meu treino&quot;, as
          respostas (experiência, dias por semana, objetivo, local e dores ou lesões) são usadas somente
          naquele momento para escolher os exercícios e não são armazenadas. O treino gerado fica salvo no seu
          plano, e as observações dele podem citar as articulações que foram evitadas.
        </li>
        <li>
          <strong>Dados técnicos essenciais:</strong> cookies de sessão para manter você conectado (e
          encerrar a sessão por segurança após 90 dias, ou antes, após 30 dias sem uso),
          a preferência de tema (claro/escuro) e, só no seu aparelho, a última forma de acesso usada
          (Google, e-mail ou chave de acesso), para indicar o botão &quot;Último acesso&quot; na tela de
          login. Essa informação não é enviada para nós.
        </li>
        <li>
          <strong>Chave de acesso (opcional):</strong> se você criar uma, guardamos só a parte pública
          da chave, o nome do aparelho (ex.: &quot;Android · Chrome&quot;) e as datas de criação e de
          último uso. O desbloqueio (como digital, rosto ou senha da tela) é conferido pelo próprio aparelho e
          nunca chega até nós. Você pode remover a chave a qualquer momento em Configurações &gt; Conta e segurança.
        </li>
      </ul>
    ),
  },
  {
    title: "3. Como usamos seus dados",
    body: (
      <p>
        Usamos os dados somente para fornecer o serviço: autenticar você, exibir e permitir a edição
        dos seus protocolos, personalizar o seu treino com os dados de saúde que você informar e enviar
        e-mails de confirmação de conta e redefinição de senha. Não
        vendemos seus dados e não os usamos para publicidade.
      </p>
    ),
  },
  {
    title: "4. Com quem compartilhamos",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Seu profissional:</strong> se você entrar no time de um profissional, ele passa a
          ver e gerenciar seus protocolos e as cargas que você registrar, e a ver, somente para leitura,
          a data de nascimento, a altura e o peso que você informou. Ao sair do time, ele deixa de
          ter acesso.
        </li>
        <li>
          <strong>Provedores de infraestrutura:</strong> banco de dados e autenticação (Supabase),
          hospedagem (Vercel), login com Google (Google) e envio de e-mails. Eles tratam os dados
          apenas para nos prestar o serviço.
        </li>
        <li>Não compartilhamos seus dados com terceiros para fins comerciais.</li>
      </ul>
    ),
  },
  {
    title: "5. Segurança",
    body: (
      <p>
        A comunicação é protegida por HTTPS e o acesso aos dados é restrito por regras no próprio
        banco: cada usuário só enxerga os seus dados, e cada profissional só enxerga os alunos do
        seu time.
      </p>
    ),
  },
  {
    title: "6. Por quanto tempo guardamos",
    body: (
      <p>
        Mantemos seus dados enquanto sua conta existir. Você pode excluir a sua conta e todos os
        dados associados a qualquer momento, direto no aplicativo (menu &quot;Configurações&quot;, opção &quot;Conta e segurança&quot;), ou
        pedir a exclusão pelo e-mail de contato. Veja o passo a passo em{" "}
        <Link className="text-primary-ink underline" href="/excluir-conta">
          Como excluir sua conta
        </Link>
        . Cópias de segurança do provedor de hospedagem podem manter os dados por um período limitado
        antes de serem descartadas.
      </p>
    ),
  },
  {
    title: "7. Seus direitos (LGPD)",
    body: (
      <p>
        Conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode solicitar a
        confirmação do tratamento, acesso, correção, anonimização, portabilidade, eliminação dos
        dados, informação sobre compartilhamento e a revogação do consentimento. Basta escrever para{" "}
        <a className="text-primary-ink underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    ),
  },
  {
    title: "8. Login com Google e dados do Google",
    body: (
      <p>
        O uso das informações recebidas das APIs do Google segue a Política de Dados do Usuário dos
        Serviços de API do Google, incluindo os requisitos de Uso Limitado. Usamos o nome e o e-mail
        do Google apenas para criar e identificar sua conta.
      </p>
    ),
  },
  {
    title: "9. Menores de idade",
    body: (
      <p>
        O serviço não é destinado a menores de 18 anos sem a supervisão de um responsável legal. Os
        dados de saúde (data de nascimento, altura e peso) e a geração de treino pelo aplicativo são
        exclusivos para maiores de 18 anos: não coletamos esses dados de menores de idade.
      </p>
    ),
  },
  {
    title: "10. Mudanças nesta política",
    body: (
      <p>
        Podemos atualizar esta política. A data da última atualização aparece no topo desta página.
      </p>
    ),
  },
];

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <Link href="/" className="flex w-fit items-center gap-2 text-brand">
          <BrandMark className="h-6 w-auto" />
          <span className="text-lg font-bold tracking-tight text-foreground">
            Gideon&apos;s Fit
          </span>
        </Link>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">Política de Privacidade</h1>
          <p className="text-sm text-muted-foreground">Última atualização: {UPDATED_AT}</p>
        </div>
        {sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <div className="text-sm leading-relaxed text-muted-foreground">{section.body}</div>
          </section>
        ))}
      </main>
    </div>
  );
}
