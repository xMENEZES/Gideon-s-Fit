import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";

export const metadata = {
  title: "Termos de Uso | Gideon's Fit",
};

const CONTACT_EMAIL = "gabrielprojects97@gmail.com";
const UPDATED_AT = "29 de dezembro de 2026";

const link = "text-primary-ink underline";

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "1. Sobre estes termos",
    body: (
      <p>
        Estes Termos de Uso regem o uso do Gideon&apos;s Fit, plataforma para profissionais (personal trainers e
        nutricionistas) e pessoas que treinam organizarem protocolos de treino e protocolos alimentares. Ao criar uma
        conta ou usar o serviço, você declara que leu e concorda com estes termos e com a{" "}
        <Link className={link} href="/privacidade">
          Política de Privacidade
        </Link>
        . Se não concordar, não use o serviço.
      </p>
    ),
  },
  {
    title: "2. Conta e acesso",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Você pode entrar com sua conta Google, com e-mail e senha ou com uma chave de acesso (o mesmo
          desbloqueio do aparelho, como digital, rosto ou senha da tela, conforme o aparelho aceitar) criada em Configurações &gt; Conta e segurança. As informações da conta devem ser verdadeiras e
          mantidas atualizadas.
        </li>
        <li>
          Você é responsável por manter sua senha em segredo, por proteger com bloqueio os aparelhos onde criou chaves
          de acesso e por tudo o que for feito na sua conta. Se perceber uso indevido, troque a senha, use &quot;Sair de
          todos os aparelhos&quot;, remova as chaves de acesso que não reconhecer e fale com a gente.
        </li>
        <li>
          O serviço não é destinado a menores de 18 anos sem a supervisão de um responsável legal. Os dados de saúde
          (Configurações &gt; Informações do perfil) e a geração de treino pelo aplicativo são exclusivos para maiores de 18 anos.
        </li>
        <li>Cada pessoa deve ter a sua própria conta; não compartilhe o acesso.</li>
      </ul>
    ),
  },
  {
    title: "3. Perfis e times",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Uso pessoal:</strong> monta e acompanha o próprio plano de treino e de alimentação.
        </li>
        <li>
          <strong>Uso profissional:</strong> monta protocolos para os alunos do seu time e, se quiser, para si mesmo.
        </li>
        <li>
          <strong>Aluno de um time:</strong> segue os protocolos montados pelo profissional. Ao entrar num time (pelo
          código e com a aprovação do profissional), você autoriza o profissional a ver o seu plano, os seus registros
          de treino e alimentação e, se informados, os seus dados de Informações do perfil, somente para acompanhar você. Você
          pode sair do time a qualquer momento.
        </li>
      </ul>
    ),
  },
  {
    title: "4. Responsabilidade do profissional",
    body: (
      <p>
        O Gideon&apos;s Fit é uma ferramenta de organização: não presta serviço de educação física, nutrição ou saúde.
        Cada profissional é o único responsável pelos protocolos que monta e orienta, pela sua habilitação e registro
        no conselho de classe e pelo cumprimento das regras da sua profissão, inclusive quanto ao sigilo dos dados dos
        seus alunos.
      </p>
    ),
  },
  {
    title: "5. Não é orientação médica",
    body: (
      <p>
        Os conteúdos do aplicativo, inclusive o treino gerado automaticamente em &quot;Gerar meu treino&quot;, são
        sugestões gerais e não substituem avaliação de médico, profissional de educação física ou nutricionista.
        Antes de começar ou mudar uma rotina de exercícios ou de alimentação, principalmente se você tiver alguma
        condição de saúde, dor ou lesão, procure um profissional. Pare a atividade se sentir dor, tontura ou mal-estar.
      </p>
    ),
  },
  {
    title: "6. Uso permitido",
    body: (
      <>
        <p>Ao usar o serviço, você se compromete a não:</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>usar o serviço para fins ilegais ou para prejudicar outras pessoas;</li>
          <li>inserir conteúdo ofensivo, discriminatório, falso ou que viole direitos de terceiros;</li>
          <li>tentar acessar contas, dados ou partes do Gideon&apos;s Fit sem autorização, ou contornar as proteções;</li>
          <li>sobrecarregar o serviço de propósito, inclusive com acessos automatizados;</li>
          <li>copiar, revender ou explorar o serviço comercialmente sem autorização.</li>
        </ul>
        <p className="mt-2">
          Contas que descumprirem estes termos podem ser suspensas ou excluídas.
        </p>
      </>
    ),
  },
  {
    title: "7. Seus conteúdos",
    body: (
      <p>
        Os protocolos, registros e demais conteúdos que você insere continuam sendo seus. Você nos autoriza a guardá-los
        e exibi-los somente para fazer o serviço funcionar (por exemplo, mostrar o seu plano para você e, se você estiver
        num time, para o seu profissional), conforme a{" "}
        <Link className={link} href="/privacidade">
          Política de Privacidade
        </Link>
        . A marca, o nome, o visual e o código do Gideon&apos;s Fit pertencem aos seus responsáveis.
      </p>
    ),
  },
  {
    title: "8. Disponibilidade",
    body: (
      <p>
        Trabalhamos para manter o serviço disponível e seguro, mas ele pode passar por instabilidades, manutenções ou
        mudanças de funcionalidades. Podemos alterar, suspender ou encerrar recursos; mudanças relevantes serão
        avisadas no próprio aplicativo ou por e-mail sempre que possível.
      </p>
    ),
  },
  {
    title: "9. Limitação de responsabilidade",
    body: (
      <p>
        Na medida permitida pela lei, o Gideon&apos;s Fit não responde por danos decorrentes do uso dos protocolos e
        orientações inseridos por profissionais ou por você, de falhas de conexão, de uso indevido da conta ou de
        interrupções do serviço. Nada nestes termos afasta direitos garantidos pelo Código de Defesa do Consumidor ou
        pela Lei Geral de Proteção de Dados.
      </p>
    ),
  },
  {
    title: "10. Encerramento da conta",
    body: (
      <p>
        Você pode excluir sua conta a qualquer momento em Configurações &gt; Conta e segurança (veja também{" "}
        <Link className={link} href="/excluir-conta">
          como excluir sua conta
        </Link>
        ). A exclusão apaga os dados da conta conforme a Política de Privacidade.
      </p>
    ),
  },
  {
    title: "11. Mudanças nestes termos",
    body: (
      <p>
        Podemos atualizar estes termos. A data da última atualização aparece no topo desta página. Se continuar usando
        o serviço depois de uma mudança, você concorda com a nova versão.
      </p>
    ),
  },
  {
    title: "12. Lei aplicável e contato",
    body: (
      <p>
        Estes termos seguem as leis do Brasil. Dúvidas, sugestões ou reclamações:{" "}
        <a className={link} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    ),
  },
];

export default function TermosPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4">
        <Link href="/" className="flex w-fit items-center gap-2 text-brand">
          <BrandMark className="h-6 w-auto" />
          <span className="text-lg font-bold tracking-tight text-foreground">Gideon&apos;s Fit</span>
        </Link>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">Termos de Uso</h1>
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
